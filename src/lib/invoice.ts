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

  // Business Info
  doc.setFontSize(10);
  doc.text(`Date: ${new Date(order.createdAt?.seconds ? order.createdAt.seconds * 1000 : order.createdAt).toLocaleDateString()}`, 20, 35);
  doc.text(`Order ID: ${order.id.slice(0, 8).toUpperCase()}`, 20, 40);
  
  // Customer Info
  if (order.customerName || order.userId) {
     doc.text(`Customer ID: ${order.userId || 'Guest'}`, 20, 50);
  }

  // Table
  const tableData = order.items.map((item: any) => [
    item.color ? `${item.name} (${item.color})` : item.name,
    item.size,
    item.quantity,
    formatPrice(item.price),
    formatPrice(item.price * item.quantity)
  ]);

  autoTable(doc, {
    startY: 60,
    head: [['Product', 'Size', 'Qty', 'Unit Price', 'Total']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [0, 0, 0] },
    styles: { font: 'helvetica', fontSize: 9 }
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;

  // Totals
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Amount: ${formatPrice(order.total)}`, pageWidth - 85, finalY);

  // Bank Details
  if (settings?.bankName && settings?.accountNumber) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('PAYMENT DETAILS:', 20, finalY + 15);
    doc.setFont('helvetica', 'normal');
    doc.text(`Bank: ${settings.bankName}`, 20, finalY + 22);
    doc.text(`Account Number: ${settings.accountNumber}`, 20, finalY + 27);
    doc.text(`Account Name: ${settings.accountName}`, 20, finalY + 32);
  }

  // Support 
  doc.setFontSize(9);
  doc.text('For support or payment confirmation, contact us via WhatsApp:', 20, finalY + 45);
  doc.text(`${settings?.whatsappNumber || '+234 814 710 6292'}`, 20, finalY + 50);

  // Footer Message
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.text('Thank you for your relentless pursuit. NEVER SETTLE.', pageWidth / 2, finalY + 65, { align: 'center' });

  doc.save(`Relentless-Invoice-${order.id.slice(0, 8)}.pdf`);
};
