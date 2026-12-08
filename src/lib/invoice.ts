import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatPrice } from './utils';

export const generateInvoicePDF = (order: any, settings: any) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFontSize(22);
  doc.text('RELENTLESS.NG', 20, 20);
  doc.setFontSize(10);
  doc.text('INVOICE', pageWidth - 40, 20);

  // Line
  doc.setLineWidth(0.5);
  doc.line(20, 25, pageWidth - 20, 25);

  // Business / Order Info
  doc.setFontSize(10);
  const orderDate = order.createdAt?.seconds
    ? new Date(order.createdAt.seconds * 1000)
    : new Date(order.createdAt || Date.now());
  doc.text(`Date: ${orderDate.toLocaleDateString()}`, 20, 35);
  doc.text(`Order ID: ${(order.id || '').slice(0, 12).toUpperCase()}`, 20, 41);
  if (order.paymentStatus) {
    doc.text(`Payment Status: ${String(order.paymentStatus).replace(/_/g, ' ').toUpperCase()}`, 20, 47);
  }
  if (order.paymentReference) {
    doc.text(`Payment Ref: ${order.paymentReference}`, 20, 53);
  }

  // Customer & Shipping Info
  let infoY = 35;
  const rightX = 110;
  const addr = order.shippingAddress;
  if (addr?.fullName || order.customerName) {
    doc.text(`Customer: ${addr?.fullName || order.customerName}`, rightX, infoY);
    infoY += 6;
  }
  if (addr?.phone || order.customerPhone) {
    doc.text(`Phone: ${addr?.phone || order.customerPhone}`, rightX, infoY);
    infoY += 6;
  }
  if (addr?.email || order.customerEmail) {
    doc.text(`Email: ${addr?.email || order.customerEmail}`, rightX, infoY);
    infoY += 6;
  }
  if (addr?.address) {
    const loc = [addr.address, addr.city, addr.state].filter(Boolean).join(', ');
    const lines = doc.splitTextToSize(`Ship To: ${loc}`, pageWidth - rightX - 15);
    doc.text(lines, rightX, infoY);
    infoY += lines.length * 5;
  }

  // Table
  const tableData = (order.items || []).map((item: any) => [
    item.color ? `${item.name} (${item.color})` : item.name,
    item.size,
    item.quantity,
    formatPrice(item.price),
    formatPrice(item.price * item.quantity)
  ]);

  const tableStartY = Math.max(62, infoY + 8);
  autoTable(doc, {
    startY: tableStartY,
    head: [['Product', 'Size', 'Qty', 'Unit Price', 'Total']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [0, 0, 0] },
    styles: { font: 'helvetica', fontSize: 9 }
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;

  // Subtotal, Shipping, Total
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const subtotal = typeof order.subtotal === 'number'
    ? order.subtotal
    : (order.items || []).reduce((acc: number, i: any) => acc + i.price * i.quantity, 0);
  const shippingFee = typeof order.shippingFee === 'number' ? order.shippingFee : 0;

  doc.text(`Subtotal: ${formatPrice(subtotal)}`, pageWidth - 85, finalY);
  doc.text(
    `Shipping (${order.shippingMethod || 'Standard'}): ${shippingFee === 0 ? 'Free / TBD' : formatPrice(shippingFee)}`,
    pageWidth - 85,
    finalY + 6
  );

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Amount: ${formatPrice(order.total)}`, pageWidth - 85, finalY + 14);

  // Bank Details
  let nextY = finalY + 28;
  if (settings?.bankName && settings?.accountNumber) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('PAYMENT DETAILS:', 20, nextY);
    doc.setFont('helvetica', 'normal');
    doc.text(`Bank: ${settings.bankName}`, 20, nextY + 6);
    doc.text(`Account Number: ${settings.accountNumber}`, 20, nextY + 11);
    doc.text(`Account Name: ${settings.accountName || 'Relentless.ng'}`, 20, nextY + 16);
    nextY += 26;
  }

  // Tracking
  if (order.trackingNumber) {
    doc.setFontSize(9);
    doc.text(
      `Shipment Tracking: ${order.courierName ? order.courierName + ' - ' : ''}${order.trackingNumber}`,
      20,
      nextY
    );
    nextY += 10;
  }

  // Support
  doc.setFontSize(9);
  doc.text('For support or payment confirmation, contact us via WhatsApp:', 20, nextY);
  doc.text(`${settings?.whatsappNumber || '+234 814 710 6292'}`, 20, nextY + 5);

  // Footer Message
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.text('Thank you for your relentless pursuit. NEVER SETTLE.', pageWidth / 2, nextY + 18, { align: 'center' });

  doc.save(`Relentless-Invoice-${(order.id || 'ORDER').slice(0, 8)}.pdf`);
};
