import { jsPDF } from 'jspdf';

const formatDate = (value) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatDuration = (minutes) => {
  if (minutes === undefined || minutes === null) return 'N/A';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m (${minutes} min)`;
  }
  return `${mins} min`;
};

export const downloadInvoice = (invoice) => {
  if (!invoice) return;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const rightEdge = pageWidth - margin;

  const invoiceNumber = String(invoice.invoiceNumber || `invoice-${invoice.id || 'receipt'}`);
  const statusText = String(invoice.paymentStatus || 'Paid').toUpperCase();

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 96, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 92, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('GETPARKED', margin, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(219, 234, 254);
  doc.text('Smart Parking System | Official Payment Invoice', margin, 62);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(invoiceNumber, rightEdge, 42, { align: 'right' });

  doc.setFontSize(9.5);
  doc.setTextColor(134, 239, 172);
  doc.text(`STATUS: ${statusText}`, rightEdge, 62, { align: 'right' });

  let y = 130;

  // Billed To & Payment Metadata
  const leftColX = margin;
  const rightColX = margin + contentWidth * 0.54;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BILLED TO', leftColX, y);
  doc.text('PAYMENT DETAILS', rightColX, y);

  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(String(invoice.userName || 'N/A'), leftColX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Date: ${formatDate(invoice.paymentDate)}`, rightColX, y);

  y += 16;
  doc.setTextColor(71, 85, 105);
  doc.text(String(invoice.userEmail || 'N/A'), leftColX, y);
  doc.text(`Method: ${invoice.paymentMethod || 'Online'}`, rightColX, y);

  if (invoice.userContact) {
    y += 16;
    doc.text(`Contact: ${invoice.userContact}`, leftColX, y);
  }
  if (invoice.transactionId) {
    if (!invoice.userContact) {
      y += 16;
    }
    doc.text(`Txn ID: ${invoice.transactionId}`, rightColX, y);
  }

  y += 28;

  // Vehicle & Session Details Box
  const sessionRows = [
    ['Parking Bay', String(invoice.slotLocation || 'N/A')],
    ['License Plate', String(invoice.vehiclePlate || 'N/A')],
    ['Vehicle Model', String(invoice.vehicleModel || 'N/A')],
    ['Vehicle Type', String(invoice.vehicleType || 'N/A')],
    ['Check-in Time', formatDate(invoice.checkInTime)],
    ['Check-out Time', formatDate(invoice.checkOutTime)],
    ['Total Duration', formatDuration(invoice.duration)],
  ];

  const boxHeight = 36 + sessionRows.length * 22 + 10;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, boxHeight, 6, 6, 'FD');

  let innerY = y + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 58, 138);
  doc.text('PARKING SESSION & VEHICLE', margin + 16, innerY);

  innerY += 14;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin + 16, innerY, rightEdge - 16, innerY);

  innerY += 18;
  sessionRows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(label, margin + 16, innerY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(value, rightEdge - 16, innerY, { align: 'right' });
    innerY += 22;
  });

  y += boxHeight + 28;

  // Charges Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('CHARGES BREAKDOWN', margin, y);

  y += 12;
  doc.setFillColor(239, 246, 255);
  doc.rect(margin, y, contentWidth, 26, 'F');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 58, 138);
  doc.text('DESCRIPTION', margin + 14, y + 17);
  doc.text('AMOUNT', rightEdge - 14, y + 17, { align: 'right' });

  y += 26;

  const chargeItems = [
    [
      invoice.hourlyRate
        ? `Parking Fee (${invoice.hourlyRate} Taka/hr)`
        : 'Parking Fee',
      `${invoice.parkingFee ?? 0} Taka`,
      false,
    ],
    [
      'Online Reservation Fee',
      `${invoice.onlineReservationFee ?? 0} Taka`,
      false,
    ],
  ];

  if (invoice.penaltyFee > 0) {
    chargeItems.push([
      `Violation Fee (${invoice.violationType || 'Violation'})`,
      `${invoice.penaltyFee} Taka`,
      true,
    ]);
  }

  chargeItems.forEach(([label, amount, isViolation]) => {
    y += 24;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    if (isViolation) {
      doc.setTextColor(190, 18, 60);
    } else {
      doc.setTextColor(51, 65, 85);
    }
    doc.text(label, margin + 14, y);
    doc.setFont('helvetica', 'bold');
    doc.text(amount, rightEdge - 14, y, { align: 'right' });

    y += 10;
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y, rightEdge, y);
  });

  y += 14;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(margin, y, contentWidth, 38, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Total Amount Paid', margin + 14, y + 23);
  doc.setTextColor(37, 99, 235);
  doc.text(`${invoice.totalAmount ?? 0} Taka`, rightEdge - 14, y + 23, { align: 'right' });

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 48;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, footerY - 16, rightEdge, footerY - 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Thank you for parking with GetParked.', margin, footerY);
  doc.text(`Generated ${formatDate(new Date())}`, rightEdge, footerY, { align: 'right' });

  const safeFilename = invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeFilename}.pdf`);
};
