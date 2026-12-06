import { Booking, Customer, Driver, Vehicle, DateFormatOption } from '../types/models';
import { formatDate, formatINR, formatTime12h, sanitizePhoneForWa } from './formatters';

export function buildCustomerDetailsForDriverMessage(params: {
  booking: Booking;
  customer?: Customer;
  vehicle?: Vehicle;
  businessName: string;
  dateFormat: DateFormatOption;
}): string {
  const { booking, customer, vehicle, businessName, dateFormat } = params;
  const stopsText =
    booking.stops && booking.stops.length > 0
      ? `\n• Stops: ${booking.stops.join(' -> ')}`
      : '';

  return [
    `*${businessName} — Trip Duty Assignment*`,
    `Booking ID: *${booking.id}*`,
    ``,
    `*Customer Details*`,
    `• Name: ${customer?.fullName || 'N/A'}`,
    `• Phone: ${customer?.mobileNumber || 'N/A'}`,
    ``,
    `*Pickup & Route*`,
    `• Pickup Date: ${formatDate(booking.travelDate, dateFormat)}`,
    `• Pickup Time: ${formatTime12h(booking.pickupTime)}`,
    `• Pickup Address: ${booking.pickupAddress}`,
    `• Drop Address: ${booking.dropAddress}${stopsText}`,
    ``,
    `*Trip Details*`,
    `• Type: ${booking.tripType}`,
    `• Est. Distance: ${booking.totalKm} km`,
    `• Vehicle: ${vehicle ? `${vehicle.name} (${vehicle.registrationNumber})` : 'Assigned Cab'}`,
    booking.notes ? `• Notes: ${booking.notes}` : '',
    ``,
    `Please confirm duty acceptance and reach pickup 15 mins early.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildDriverDetailsForCustomerMessage(params: {
  booking: Booking;
  customer?: Customer;
  driver?: Driver;
  vehicle?: Vehicle;
  businessName: string;
  businessPhone: string;
  dateFormat: DateFormatOption;
  remainingAmount: number;
}): string {
  const {
    booking,
    customer,
    driver,
    vehicle,
    businessName,
    businessPhone,
    dateFormat,
    remainingAmount,
  } = params;

  return [
    `Namaste ${customer?.fullName || 'Guest'},`,
    `Your cab with *${businessName}* is assigned!`,
    ``,
    `*Booking ID:* ${booking.id}`,
    `*Date & Time:* ${formatDate(booking.travelDate, dateFormat)} at ${formatTime12h(booking.pickupTime)}`,
    ``,
    `*Driver & Vehicle Details*`,
    `• Driver Name: ${driver?.name || 'To be assigned'}`,
    `• Driver Phone: ${driver?.mobileNumber || 'N/A'}`,
    `• Vehicle: ${vehicle?.name || 'N/A'}`,
    `• Vehicle No: *${vehicle?.registrationNumber || 'N/A'}*`,
    ``,
    `*Trip Route*`,
    `• Pickup: ${booking.pickupAddress}`,
    `• Drop: ${booking.dropAddress}`,
    remainingAmount > 0 ? `• Balance Due: ${formatINR(remainingAmount)}` : `• Payment Status: Paid in Full`,
    ``,
    `For assistance call ${businessPhone}. Wishing you a safe journey!`,
  ].join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = sanitizePhoneForWa(phone);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

export function buildWhatsAppAppUrl(phone: string, message: string): string {
  const cleanPhone = sanitizePhoneForWa(phone);
  const encoded = encodeURIComponent(message);
  return cleanPhone
    ? `whatsapp://send?phone=${cleanPhone}&text=${encoded}`
    : `whatsapp://send?text=${encoded}`;
}
