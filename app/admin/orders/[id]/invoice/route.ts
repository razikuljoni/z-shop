import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildInvoiceHtml } from '@/lib/invoice';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission('orders:invoice');
  } catch {
    return new NextResponse('Forbidden', { status: 403 });
  }
  const { id } = await params;
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(buildInvoiceHtml(order), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename="invoice-${order.orderNumber}.html"`,
      'Cache-Control': 'no-store',
    },
  });
}
