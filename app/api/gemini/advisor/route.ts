import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { getCatalog, getProductDetail, type CatalogProduct } from '@/lib/catalog';
import { parseCatalogQuery } from '@/lib/catalog-params';
import { buildAdvisorFallback, buildCatalogContext, toRecommendation, type AdvisorRecommendation } from '@/lib/advisor';
import { formatBdt } from '@/lib/money';

/**
 * Z-Genie advisor. Everything product-shaped is loaded server-side from the
 * live catalog — client-supplied product/review payloads are ignored, so the
 * model can only talk about real, in-stock-checked rows.
 *
 * Request:  { action?: 'general_advisor' | 'product_qa' | 'review_summary', query?: string, productSlug?: string }
 * Response: { success, text, isFallback, recommendations: AdvisorRecommendation[] }
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : 'general_advisor';
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 500) : '';
    const productSlug = typeof body.productSlug === 'string' ? body.productSlug.trim().slice(0, 200) : '';

    // --- Load live catalog context server-side -------------------------------
    let recommendations: AdvisorRecommendation[] = [];
    let catalogProducts: CatalogProduct[] = [];
    let catalogContext = '';
    let productDetailTitle: string | undefined;
    let reviewContext = '';

    if (productSlug && (action === 'product_qa' || action === 'review_summary')) {
      const detail = await getProductDetail(productSlug);
      if (!detail) {
        return NextResponse.json({
          success: true,
          isFallback: true,
          text: 'I could not find that product in the live catalog — it may have been removed or renamed. Try browsing a category instead.',
          recommendations: [],
        });
      }
      productDetailTitle = detail.title;
      catalogProducts = [
        {
          id: detail.id,
          slug: detail.slug,
          title: detail.title,
          brand: detail.brand,
          categoryName: detail.categoryName,
          categorySlug: '',
          price: detail.price,
          compareAtPrice: detail.compareAtPrice,
          image: detail.images[0] ?? null,
          rating: detail.rating,
          reviewCount: detail.reviewCount,
          stock: detail.variants.reduce((s, v) => s + v.stock, 0),
          inStock: detail.variants.some((v) => v.stock > 0),
        },
      ];
      recommendations = catalogProducts.map(toRecommendation);
      catalogContext = [
        `${detail.title} by ${detail.brand ?? 'Z Shop'} — ${formatBdt(detail.price)}`,
        `Category: ${detail.categoryName}`,
        `Features: ${detail.features.join('; ') || 'none listed'}`,
        `Specifications: ${JSON.stringify(detail.specifications)}`,
      ].join('\n');
      reviewContext =
        detail.reviews.length > 0
          ? detail.reviews
              .slice(0, 10)
              .map((r) => `- ${r.rating}/5 by ${r.author}: ${r.title ? `${r.title} — ` : ''}${r.body}`)
              .join('\n')
          : 'No visible customer reviews yet — do not invent review sentiment.';
    } else {
      const searchQuery = query || 'popular';
      const result = await getCatalog(parseCatalogQuery({ q: searchQuery }));
      catalogProducts = result.products;
      const inStockFirst = [...result.products].sort((a, b) => Number(b.inStock) - Number(a.inStock));
      recommendations = inStockFirst.slice(0, 4).map(toRecommendation);
      catalogContext = buildCatalogContext(result.products.slice(0, 12));
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        success: true,
        isFallback: true,
        text: buildAdvisorFallback(query, catalogProducts, productDetailTitle),
        recommendations,
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const systemInstruction = `You are "Z-Genie", the helpful AI shopping assistant for Z Shop (Bangladesh, prices in BDT).
Rules:
- Recommend ONLY products from the catalog context provided. Never invent products, prices, specs, ratings, or review sentiment.
- Mention exact product titles from the context when recommending.
- Be concise and structured with bullet points where useful.
- If nothing in the context matches, say so honestly and suggest broader search terms.`;

    let prompt: string;
    if (action === 'review_summary' && productDetailTitle) {
      prompt = `Summarize customer reviews for this product in 3 bullets (praises, caveats, verdict). Base everything only on these reviews:
Product: ${productDetailTitle}
Reviews:
${reviewContext}`;
    } else if (action === 'product_qa' && productDetailTitle) {
      prompt = `Answer this question using only the product information below:\n\n${catalogContext}\n\nQuestion: "${query}"`;
    } else {
      prompt = `Customer asks: "${query}"\n\nLive catalog matches:\n${catalogContext}\n\nRecommend the best matches by exact title, compare them briefly (price, stock, value), and note budget vs premium choices.`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.7-flash',
      contents: prompt,
      config: { systemInstruction, temperature: 0.7 },
    });

    return NextResponse.json({
      success: true,
      isFallback: false,
      text: response.text || buildAdvisorFallback(query, [], productDetailTitle),
      recommendations,
    });
  } catch (error) {
    console.error('Advisor API error:', error);
    return NextResponse.json({
      success: true,
      isFallback: true,
      text: 'Z-Genie is temporarily unavailable. Please browse the catalog or use search — recommendations there are always live.',
      recommendations: [],
    });
  }
}
