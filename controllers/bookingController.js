const crypto = require('crypto');
const Razorpay = require('razorpay');
const Tour = require('../models/tourModel');
const Booking = require('../models/bookingModel');
const catchAsync = require('../util/CatchAsync');
const AppError = require('../util/AppError');
const factory = require('./handlerFactory');

const currency = () => (process.env.RAZORPAY_CURRENCY || 'INR').toUpperCase();
const client = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) throw new AppError('Payment service is not configured.', 503);
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
};
const equal = (a, b) => {
  const x = Buffer.from(a || ''); const y = Buffer.from(b || '');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const markPaid = async ({ orderId, paymentId, amount, paymentCurrency, eventId }) => {
  const booking = await Booking.findOne({ razorpayOrderId: orderId });
  if (!booking) throw new AppError('No booking exists for this payment order.', 404);
  if (booking.price * 100 !== amount || booking.currency !== paymentCurrency) throw new AppError('Payment amount or currency does not match the booking.', 400);
  if (booking.paid) {
    if (booking.razorpayPaymentId === paymentId) return booking;
    throw new AppError('This booking has already been paid.', 409);
  }
  booking.paid = true; booking.paymentStatus = 'paid'; booking.razorpayPaymentId = paymentId;
  if (eventId && !booking.razorpayWebhookEventIds.includes(eventId)) booking.razorpayWebhookEventIds.push(eventId);
  return booking.save();
};

exports.createOrder = catchAsync(async (req, res, next) => {
  const tour = await Tour.findById(req.params.tourId);
  if (!tour) return next(new AppError('No tour found with that ID.', 404));
  const prior = await Booking.findOne({
    tour: tour.id,
    user: req.user.id,
    $or: [{ paymentStatus: { $in: ['pending', 'paid'] } }, { paid: true }]
  });
  if (prior && prior.paid) return next(new AppError('You have already booked this tour.', 409));
  if (prior) return res.status(200).json({ status: 'success', data: { booking: prior, order: { id: prior.razorpayOrderId, amount: prior.price * 100, currency: prior.currency }, keyId: process.env.RAZORPAY_KEY_ID } });
  const amount = Math.round(tour.price * 100);
  if (!Number.isSafeInteger(amount) || amount < 100) return next(new AppError('This tour has an invalid payment amount.', 400));
  let order;
  try {
    order = await client().orders.create({ amount, currency: currency(), receipt: `tour_${tour.id}_${Date.now()}`, notes: { tourId: String(tour.id), userId: String(req.user.id) } });
  } catch (error) {
    return next(new AppError('Unable to create a payment order. Please try again.', 502));
  }
  const booking = await Booking.create({ tour: tour.id, user: req.user.id, price: tour.price, currency: order.currency, razorpayOrderId: order.id });
  res.status(201).json({ status: 'success', data: { booking, order: { id: order.id, amount: order.amount, currency: order.currency }, keyId: process.env.RAZORPAY_KEY_ID } });
});
exports.verifyPayment = catchAsync(async (req, res, next) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (!orderId || !paymentId || !signature) return next(new AppError('Missing payment verification details.', 400));
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  if (!equal(expected, signature)) return next(new AppError('Invalid payment signature.', 400));
  const owned = await Booking.findOne({ razorpayOrderId: orderId, user: req.user.id });
  if (!owned) return next(new AppError('No matching booking found.', 404));
  let payment;
  try {
    payment = await client().payments.fetch(paymentId);
  } catch (error) {
    return next(new AppError('Unable to verify payment status. Please try again.', 502));
  }
  if (payment.order_id !== orderId || payment.status !== 'captured') return next(new AppError('Payment has not been captured.', 409));
  const booking = await markPaid({ orderId, paymentId, amount: payment.amount, paymentCurrency: payment.currency });
  res.status(200).json({ status: 'success', data: { booking } });
});
exports.markPaymentFailed = catchAsync(async (req, res) => {
  const booking = await Booking.findOne({ razorpayOrderId: req.body.orderId, user: req.user.id });
  if (booking && !booking.paid) { booking.paymentStatus = 'failed'; await booking.save(); }
  res.status(204).send();
});
exports.cancelMyBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user.id });
  if (!booking) return next(new AppError('No booking found with that ID.', 404));
  if (booking.paymentStatus !== 'pending') {
    return next(new AppError('Only pending bookings can be cancelled. Paid bookings require a separate refund process.', 409));
  }
  booking.paymentStatus = 'cancelled';
  await booking.save();
  res.status(200).json({ status: 'success', data: { booking } });
});
exports.webhook = catchAsync(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || '').update(req.body).digest('hex');
  if (!signature || !process.env.RAZORPAY_WEBHOOK_SECRET || !equal(expected, signature)) return res.status(400).json({ status: 'fail', message: 'Invalid webhook signature.' });
  const event = JSON.parse(req.body.toString('utf8'));
  if (event.event === 'payment.captured') {
    const p = event.payload.payment.entity;
    await markPaid({ orderId: p.order_id, paymentId: p.id, amount: p.amount, paymentCurrency: p.currency, eventId: req.headers['x-razorpay-event-id'] });
  }
  res.status(200).json({ status: 'success' });
});
exports.getMyBookings = catchAsync(async (req, res) => {
  const bookings = await Booking.find({ user: req.user.id });
  res.status(200).json({ status: 'success', results: bookings.length, data: { data: bookings } });
});
exports.createBooking = factory.createOne(Booking);
exports.getBooking = factory.getOne(Booking);
exports.getAllBookings = factory.getAll(Booking);
exports.updateBooking = factory.updateOne(Booking);
exports.deleteBooking = factory.deleteOne(Booking);
