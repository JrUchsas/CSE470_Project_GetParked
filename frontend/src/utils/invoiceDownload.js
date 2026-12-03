export const downloadInvoice = (invoice) => {
  const lines = [
    '========================================',
    '           GETPARKED INVOICE            ',
    '========================================',
    `Invoice #       : ${invoice.invoiceNumber || invoice.id}`,
    `Payment Date    : ${invoice.paymentDate ? new Date(invoice.paymentDate).toLocaleString() : 'N/A'}`,
    `Payment Status  : ${invoice.paymentStatus || 'Paid'}`,
    `Payment Method  : ${invoice.paymentMethod || 'Online'}`,
    '----------------------------------------',
    `Customer        : ${invoice.userName || 'N/A'}`,
    `Email           : ${invoice.userEmail || 'N/A'}`,
    ...(invoice.userContact ? [`Contact         : ${invoice.userContact}`] : []),
    '----------------------------------------',
    `Vehicle Plate   : ${invoice.vehiclePlate || 'N/A'}`,
    `Vehicle Model   : ${invoice.vehicleModel || 'N/A'}`,
    `Vehicle Type    : ${invoice.vehicleType || 'N/A'}`,
    '----------------------------------------',
    `Slot Location   : ${invoice.slotLocation || 'N/A'}`,
    `Check-in Time   : ${invoice.checkInTime ? new Date(invoice.checkInTime).toLocaleString() : 'N/A'}`,
    `Check-out Time  : ${invoice.checkOutTime ? new Date(invoice.checkOutTime).toLocaleString() : 'N/A'}`,
    `Duration        : ${invoice.duration ?? 0} minutes`,
    '----------------------------------------',
    `Parking Fee     : ${invoice.parkingFee ?? 0} Taka`,
    `Online Res. Fee : ${invoice.onlineReservationFee ?? 20} Taka`,
    ...(invoice.penaltyFee > 0 ? [`Violation Fee   : ${invoice.penaltyFee} Taka (${invoice.violationType || 'Violation'})`] : []),
    `Total Amount    : ${invoice.totalAmount ?? 0} Taka`,
    '========================================',
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${invoice.invoiceNumber || `invoice-${invoice.id}`}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
