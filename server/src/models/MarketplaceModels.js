import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, lowercase: true, trim: true },
    price: { type: Number, required: true, min: 1 },
    unit: { type: String, default: 'unit' },
    priceLabel: { type: String, default: '' },
    stockQty: { type: Number, default: 50, min: 0 },
    stockStatus: {
      type: String,
      enum: ['in-stock', 'low-stock', 'out-of-stock'],
      default: 'in-stock',
    },
    expiryDate: { type: String, default: '' },
    seller: { type: String, default: 'AgriConnect Agro Store' },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    location: { type: String, default: 'maharashtra', lowercase: true },
    image: { type: String, default: '' },
    description: { type: String, default: '' },
    isShopInventory: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderCode: { type: String, required: true },
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sellerName: { type: String, default: '' },
    customer: { type: String, required: true },
    product: { type: String, required: true },
    productId: { type: String, default: '' },
    quantity: { type: String, required: true },
    qtyCount: { type: Number, default: 1 },
    amount: { type: Number, required: true },
    subtotal: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
    promoCode: { type: String, default: '' },
    paymentMethod: {
      type: String,
      enum: ['cod', 'razorpay'],
      default: 'cod',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
    },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    invoiceNumber: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
    },
    date: { type: String, required: true },
    dateLabel: { type: String, default: '' },
    address: { type: String, default: '' },
    trackingStep: { type: Number, default: 1 },
  },
  { timestamps: true }
);

const cropInquirySchema = new mongoose.Schema(
  {
    buyerName: { type: String, required: true },
    buyerPhone: { type: String, default: '' },
    message: { type: String, required: true },
    date: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending',
    },
  },
  { _id: true }
);

const cropListingSchema = new mongoose.Schema(
  {
    cropName: { type: String, required: true, trim: true },
    variety: { type: String, default: 'Standard Grade' },
    quantity: { type: String, required: true },
    price: { type: String, required: true },
    harvestDate: { type: String, default: '' },
    location: { type: String, default: 'Maharashtra' },
    sellerName: { type: String, required: true },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    image: { type: String, default: '' },
    description: { type: String, default: '' },
    inquiries: { type: [cropInquirySchema], default: [] },
  },
  { timestamps: true }
);

const rentalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'Other Machinery' },
    price: { type: String, required: true },
    duration: { type: String, default: 'Hourly or Daily' },
    availability: { type: String, default: 'Available' },
    owner: { type: String, required: true },
    ownerRole: { type: String, default: 'farmer' },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    location: { type: String, default: 'India' },
    image: { type: String, default: '' },
    specs: { type: String, default: '' },
  },
  { timestamps: true }
);

const rentalInquirySchema = new mongoose.Schema(
  {
    rentalId: { type: String, required: true },
    equipmentName: { type: String, required: true },
    owner: { type: String, required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requester: { type: String, required: true },
    requesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    startDate: { type: String, required: true },
    durationNote: { type: String, default: '1 Day' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'declined'],
      default: 'pending',
    },
    createdAtLabel: { type: String, default: '' },
  },
  { timestamps: true }
);

const promotionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    code: { type: String, required: true },
    discount: { type: String, required: true },
    validTill: { type: String, default: '' },
    status: { type: String, default: 'Active' },
    redemptions: { type: Number, default: 0 },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sellerName: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Product = mongoose.model('Product', productSchema);
export const Order = mongoose.model('Order', orderSchema);
export const CropListing = mongoose.model('CropListing', cropListingSchema);
export const EquipmentRental = mongoose.model('EquipmentRental', rentalSchema);
export const RentalInquiry = mongoose.model('RentalInquiry', rentalInquirySchema);
export const Promotion = mongoose.model('Promotion', promotionSchema);
