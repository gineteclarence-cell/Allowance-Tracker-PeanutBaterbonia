import { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../../lib/firebase-admin.ts';
import {
  getOrCreateFirebaseStudent,
  getStudentById,
  sanitizeStudent,
  verifySessionToken,
} from '../services/authService.ts';

export interface AuthenticatedStudent {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  campusProgram: string;
  boardingHouse: string;
  hasFirebaseLink: boolean;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  student?: AuthenticatedStudent;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
    });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({
      error: 'Authentication token is missing. Please sign in again.',
    });
  }

  // 1. Check custom signed student session token
  if (token.startsWith('st.')) {
    const payload = verifySessionToken(token);
    if (!payload) {
      return res.status(401).json({
        error: 'Your session has expired or is invalid. Please sign in again.',
      });
    }
    try {
      const student = await getStudentById(payload.sub);
      if (!student) {
        return res.status(401).json({ error: 'Student account not found.' });
      }
      req.student = sanitizeStudent(student);
      return next();
    } catch (err) {
      console.error('Error loading student for session:', err);
      return res.status(500).json({ error: 'Failed to authenticate session.' });
    }
  }

  // 2. Otherwise verify as Firebase ID Token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) {
      return res.status(401).json({
        error: 'Verified Google account is missing an email address.',
      });
    }
    const student = await getOrCreateFirebaseStudent({
      firebaseUid: decoded.uid,
      email: decoded.email,
      fullName: decoded.name,
    });
    req.student = sanitizeStudent(student);
    return next();
  } catch (err) {
    console.error('Token verification failed:', err);
    return res.status(401).json({
      error: 'Unauthorized: Invalid or expired authentication token.',
    });
  }
};
