import mongoose from 'mongoose'

const chatRequestSchema = new mongoose.Schema({
  fromUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  toUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined', 'removed'],
    default: 'pending',
  },
  removedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  removedAt: Date,
}, { timestamps: true })

chatRequestSchema.index({ fromUser: 1, toUser: 1 })
chatRequestSchema.index({ toUser: 1, status: 1 })
chatRequestSchema.index({ fromUser: 1, status: 1 })

const ChatRequest = mongoose.model('ChatRequest', chatRequestSchema)
export default ChatRequest
