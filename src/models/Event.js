import mongoose from 'mongoose'

const eventSchema = new mongoose.Schema({
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    maxlength: 100,
    trim: true,
  },
  description: {
    type: String,
    maxlength: 500,
    trim: true,
    default: '',
  },
  interest: {
    type: String,
    trim: true,
  },
  chatMode: {
    type: String,
    enum: ['open', 'admin_only'],
    default: 'open',
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  },
  startTime: {
    type: Date,
    required: true,
  },
  endTime: {
    type: Date,
  },
  attendees: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  }],
}, {
  timestamps: true,
})

eventSchema.index({ location: '2dsphere' })
eventSchema.index({ creator: 1, startTime: -1 })

const Event = mongoose.model('Event', eventSchema)
export default Event
