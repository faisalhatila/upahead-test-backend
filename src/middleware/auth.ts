import { Request, Response, NextFunction } from 'express';
import { getAuth } from '../config/firebase';

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email?: string;
        name?: string;
      };
    }
  }
}

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'No valid authorization header found. Expected format: Bearer <token>'
      });
      return;
    }

    const token = authHeader.split('Bearer ')[1];
    
    if (!token) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'No token provided'
      });
      return;
    }

    // Verify the Firebase ID token
    const auth = getAuth();
    const decodedToken = await auth.verifyIdToken(token);
    
    // Add user information to request object
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name
    };

    next();
  } catch (error: any) {
    console.error('Authentication error:', error);
    
    // Handle specific Firebase Auth errors
    if (error.code === 'auth/id-token-expired') {
      res.status(401).json({
        error: 'Token Expired',
        message: 'The provided token has expired. Please refresh your authentication.'
      });
      return;
    }
    
    if (error.code === 'auth/invalid-id-token') {
      res.status(401).json({
        error: 'Invalid Token',
        message: 'The provided token is invalid or malformed.'
      });
      return;
    }
    
    if (error.code === 'auth/user-disabled') {
      res.status(403).json({
        error: 'User Disabled',
        message: 'This user account has been disabled.'
      });
      return;
    }

    // Generic authentication error
    res.status(401).json({
      error: 'Authentication Failed',
      message: 'Failed to verify authentication token.'
    });
  }
};
