import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'

export function setupSocket(server, app) {
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  })

  app.set('io', io)

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
    if (!token) {
      return next(new Error('Authentication required'))
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      socket.userId = decoded.id
      next()
    } catch {
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.userId}`)
    socket.join(`user:${socket.userId}`)

    socket.on('join_room', (roomId) => {
      if (roomId.startsWith('event:')) {
        socket.join(roomId)
        console.log(`${socket.userId} joined event room ${roomId}`)
      } else {
        const [a, b] = roomId.split(':')
        if (a === socket.userId || b === socket.userId) {
          socket.join(roomId)
          console.log(`${socket.userId} joined room ${roomId}`)
        }
      }
    })

    socket.on('leave_room', (roomId) => {
      socket.leave(roomId)
    })

    socket.on('typing', ({ roomId, username }) => {
      socket.to(roomId).emit('user_typing', { username })
    })

    socket.on('stop_typing', ({ roomId }) => {
      socket.to(roomId).emit('user_stop_typing')
    })

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.userId}`)
    })
  })

  return io
}
