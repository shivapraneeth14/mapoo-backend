import { Router } from 'express'
import { body, param, query } from 'express-validator'

import { handleValidation } from '../middleware/validate.js'
import { authenticate } from '../middleware/auth.js'
import { eventLimiter } from '../middleware/rateLimit.js'
import {
  createEvent,
  getEvents,
  updateEvent,
  deleteEvent,
  joinEvent,
  leaveEvent,
  removeMember,
} from '../controllers/eventController.js'

const router = Router()

router.get('/', authenticate, [
  query('lat').optional({ values: 'falsy' }).isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('lng').optional({ values: 'falsy' }).isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
], handleValidation, getEvents)

router.post('/', authenticate, eventLimiter, [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('startTime').isISO8601().withMessage('Valid start time is required'),
], handleValidation, createEvent)

router.patch('/:id', authenticate, [
  param('id').isMongoId().withMessage('Invalid event ID'),
], handleValidation, updateEvent)

router.delete('/:id', authenticate, [
  param('id').isMongoId().withMessage('Invalid event ID'),
], handleValidation, deleteEvent)

router.post('/:id/join', authenticate, [
  param('id').isMongoId().withMessage('Invalid event ID'),
], handleValidation, joinEvent)

router.post('/:id/leave', authenticate, [
  param('id').isMongoId().withMessage('Invalid event ID'),
], handleValidation, leaveEvent)

router.post('/:id/removeMember', authenticate, [
  param('id').isMongoId().withMessage('Invalid event ID'),
  body('userId').isMongoId().withMessage('Invalid user ID'),
], handleValidation, removeMember)

export default router
