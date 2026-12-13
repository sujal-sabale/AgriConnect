import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    type: { type: String, enum: ['farmer', 'shopkeeper'], default: 'farmer' },
    location: { type: String, default: 'Pune, Maharashtra', trim: true },
    phone: { type: String, default: '', trim: true },
    shopName: { type: String, default: '', trim: true },
    shopAddress: { type: String, default: '', trim: true },
    shopCategory: { type: String, default: '', trim: true },
    gstNumber: { type: String, default: '', trim: true },
    title: { type: String, default: '', trim: true },
    experience: { type: String, default: '', trim: true },
    techniques: { type: String, default: '', trim: true },
    achievements: { type: String, default: '', trim: true },
    certifications: { type: String, default: '', trim: true },
    bio: { type: String, default: '' },
    expertise: { type: [String], default: [] },
    savedSchemes: { type: [String], default: ['pm-kisan'] },
    wishlist: { type: [String], default: [] },
    marketFavorites: { type: [String], default: [] },
    marketPriceAlerts: { type: [mongoose.Schema.Types.Mixed], default: [] },
    aiChats: { type: [mongoose.Schema.Types.Mixed], default: [] },
    following: { type: [String], default: [] },
    blockedUsers: { type: [String], default: [] },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    type: this.type,
    location: this.location,
    phone: this.phone,
    shopName: this.shopName || '',
    shopAddress: this.shopAddress || '',
    shopCategory: this.shopCategory || '',
    gstNumber: this.gstNumber || '',
    title: this.title || '',
    experience: this.experience || '',
    techniques: this.techniques || '',
    achievements: this.achievements || '',
    certifications: this.certifications || '',
    bio: this.bio || '',
    expertise: this.expertise,
    savedSchemes: this.savedSchemes,
    wishlist: this.wishlist || [],
    marketFavorites: this.marketFavorites || [],
    marketPriceAlerts: this.marketPriceAlerts || [],
    aiChats: this.aiChats || [],
  };
};

export default mongoose.model('User', userSchema);
