import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  username: {
    type: String,
    required: true,
    trim: true,
    minlength: 3,
    maxlength: 20,
  },
  usernameLower: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
    minlength: 8,
  },
  interests: [{
    type: String,
    trim: true,
  }],
  bio: {
    type: String,
    maxlength: 500,
    default: '',
  },
  avatarCategory: {
    type: String,
    default: 'default',
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
    },
    coordinates: {
      type: [Number],
    },
  },
  locationPrivacy: {
    type: String,
    enum: ['visible', 'fuzzed', 'hidden'],
    default: 'fuzzed',
  },
  messagePermission: {
    type: String,
    enum: ['everyone', 'matches', 'nobody'],
    default: 'everyone',
  },
  resetToken: String,
  resetTokenExpiry: Date,
  blockedUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  hostedEventsCount: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
})

userSchema.index({ location: '2dsphere' })
userSchema.index({ resetTokenExpiry: 1 }, { expireAfterSeconds: 0 })

userSchema.pre('validate', function (next) {
  if (this.isModified('username') || this.isNew) {
    this.usernameLower = this.username.toLowerCase()
  }
  next()
})

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next()
  this.password = await bcrypt.hash(this.password, 12)
  next()
})

userSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password)
}

userSchema.methods.toPublicJSON = function () {
  return {
    id: this._id,
    username: this.username,
    bio: this.bio,
    interests: this.interests,
    avatarCategory: this.avatarCategory,
    locationPrivacy: this.locationPrivacy,
    messagePermission: this.messagePermission,
    hostedEventsCount: this.hostedEventsCount,
    lat: this.location?.coordinates?.[1] || null,
    lng: this.location?.coordinates?.[0] || null,
  }
}

const User = mongoose.model('User', userSchema)
export default User
