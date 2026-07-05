import { Router } from 'express'
import { body, param, query } from 'express-validator'
import { handleValidation } from '../middleware/validate.js'
import { authenticate } from '../middleware/auth.js'
import { chatRequestLimiter } from '../middleware/rateLimit.js'
import {
  sendRequest,
  getRequests,
  getChatStatus,
  acceptRequest,
  declineRequest,
  cancelRequest,
  removeConnection,
  sendMessage,
  getMessages,
  unsendMessage,
  hideMessage,
  markAsRead,
} from '../controllers/chatController.js'

const router = Router()

router.post('/request',
  authenticate,
  chatRequestLimiter,
  [
    body('toUserId').isMongoId().withMessage('Invalid user ID'),
  ],
  handleValidation,
  sendRequest,
)

router.get('/requests',
  authenticate,
  getRequests,
)

router.patch('/request/:id/accept',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid request ID'),
  ],
  handleValidation,
  acceptRequest,
)

router.get('/status/:userId',
  authenticate,
  [
    param('userId').isMongoId().withMessage('Invalid user ID'),
  ],
  handleValidation,
  getChatStatus,
)

router.delete('/request/:id',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid request ID'),
  ],
  handleValidation,
  cancelRequest,
)

router.patch('/request/:id/remove',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid request ID'),
  ],
  handleValidation,
  removeConnection,
)

router.patch('/request/:id/decline',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid request ID'),
  ],
  handleValidation,
  declineRequest,
)

router.post('/messages',
  authenticate,
  [
    body('roomId').notEmpty().withMessage('Room ID is required'),
    body('content').trim().isLength({ min: 1, max: 2000 }).withMessage('Message is required'),
  ],
  handleValidation,
  sendMessage,
)

router.get('/messages',
  authenticate,
  [
    query('roomId').notEmpty().withMessage('Room ID is required'),
  ],
  handleValidation,
  getMessages,
)

router.patch('/read',
  authenticate,
  [
    body('roomId').notEmpty().withMessage('roomId is required'),
  ],
  handleValidation,
  markAsRead,
)

router.delete('/messages/:id',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid message ID'),
  ],
  handleValidation,
  unsendMessage,
)

router.patch('/messages/:id/hide',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid message ID'),
  ],
  handleValidation,
  hideMessage,
)

export default router
