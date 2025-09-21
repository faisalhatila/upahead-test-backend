import express from 'express';
import multer from 'multer';
import { processFile } from '../utils/fileProcessor';
import { FirestoreService } from '../services/firestoreService';
import { createError } from '../middleware/errorHandler';

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.csv', '.xlsx', '.xls'];
    const fileExtension = file.originalname.toLowerCase().substring(file.originalname.lastIndexOf('.'));
    
    if (allowedTypes.includes(fileExtension)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Allowed types: ${allowedTypes.join(', ')}`));
    }
  }
});

// POST /api/assignments/upload - Upload and process CSV/Excel file
router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: {
          message: 'No file uploaded',
          statusCode: 400
        }
      });
    }

    if (!req.user?.uid) {
      throw createError('User not authenticated', 401);
    }

    const { originalname, buffer } = req.file;
    const userId = req.user.uid;

    console.log(`📁 Processing file: ${originalname} for user: ${userId}`);

    // Process the uploaded file
    const result = await processFile(buffer, originalname, userId);
    
    console.log('📊 File processing result:', {
      success: result.success,
      totalRows: result.totalRows,
      validRows: result.validRows,
      invalidRows: result.invalidRows,
      assignmentsCount: result.assignments.length,
      errorsCount: result.errors.length
    });

    // If there are validation errors, return them immediately
    if (result.errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'File processing failed due to validation errors',
        data: {
          totalRows: result.totalRows,
          validRows: result.validRows,
          invalidRows: result.invalidRows,
          errors: result.errors
        }
      });
    }

    // If no validation errors, proceed to save to Firestore
    let savedAssignments: string[] = [];
    let saveError: string | null = null;

    try {
      if (result.assignments.length > 0) {
        console.log('💾 Attempting to save assignments to Firestore...');
        const firestoreService = new FirestoreService();
        savedAssignments = await firestoreService.saveAssignmentsBatch(result.assignments);
        console.log('✅ Successfully saved assignments:', savedAssignments.length);
      } else {
        console.log('⚠️ No assignments to save');
      }

      // Success response after saving to Firestore
      return res.status(200).json({
        success: true,
        message: 'File processed and saved successfully',
        data: {
          totalRows: result.totalRows,
          validRows: result.validRows,
          invalidRows: result.invalidRows,
          savedCount: savedAssignments.length,
          assignmentIds: savedAssignments
        }
      });

    } catch (error: any) {
      console.error('Firestore save error:', error);
      
      // Error response if Firestore save fails
      return res.status(500).json({
        success: false,
        message: 'File validation passed but failed to save to database',
        data: {
          totalRows: result.totalRows,
          validRows: result.validRows,
          invalidRows: result.invalidRows,
          savedCount: 0,
          error: error.message
        }
      });
    }

  } catch (error: any) {
    console.error('File upload error:', error);
    return next(error);
  }
});

// GET /api/assignments - Get user's assignments
router.get('/', async (req, res, next) => {
  try {
    if (!req.user?.uid) {
      throw createError('User not authenticated', 401);
    }

    const userId = req.user.uid;
    const limit = parseInt(req.query.limit as string) || 100;

    const firestoreService = new FirestoreService();
    const assignments = await firestoreService.getUserAssignments(userId, limit);

    res.status(200).json({
      success: true,
      data: {
        assignments,
        count: assignments.length
      }
    });

  } catch (error: any) {
    console.error('Get assignments error:', error);
    next(error);
  }
});

// GET /api/assignments/stats - Get user's assignment statistics
router.get('/stats', async (req, res, next) => {
  try {
    if (!req.user?.uid) {
      throw createError('User not authenticated', 401);
    }

    const userId = req.user.uid;
    const firestoreService = new FirestoreService();
    const stats = await firestoreService.getUserAssignmentStats(userId);

    res.status(200).json({
      success: true,
      data: stats
    });

  } catch (error: any) {
    console.error('Get assignment stats error:', error);
    next(error);
  }
});

// GET /api/assignments/:id - Get specific assignment
router.get('/:id', async (req, res, next) => {
  try {
    if (!req.user?.uid) {
      throw createError('User not authenticated', 401);
    }

    const assignmentId = req.params.id;
    const firestoreService = new FirestoreService();
    const assignment = await firestoreService.getAssignmentById(assignmentId);

    if (!assignment) {
      throw createError('Assignment not found', 404);
    }

    // Check if assignment belongs to the authenticated user
    if (assignment.userId !== req.user.uid) {
      throw createError('Access denied', 403);
    }

    res.status(200).json({
      success: true,
      data: assignment
    });

  } catch (error: any) {
    console.error('Get assignment error:', error);
    next(error);
  }
});

// PUT /api/assignments/:id - Update assignment
router.put('/:id', async (req, res, next) => {
  try {
    if (!req.user?.uid) {
      throw createError('User not authenticated', 401);
    }

    const assignmentId = req.params.id;
    const updates = req.body;

    // Get the assignment first to check ownership
    const firestoreService = new FirestoreService();
    const assignment = await firestoreService.getAssignmentById(assignmentId);
    
    if (!assignment) {
      throw createError('Assignment not found', 404);
    }

    if (assignment.userId !== req.user.uid) {
      throw createError('Access denied', 403);
    }

    // Remove fields that shouldn't be updated
    delete updates.userId;
    delete updates.createdAt;
    delete updates.id;

    await firestoreService.updateAssignment(assignmentId, updates);

    res.status(200).json({
      success: true,
      message: 'Assignment updated successfully'
    });

  } catch (error: any) {
    console.error('Update assignment error:', error);
    next(error);
  }
});

// DELETE /api/assignments/:id - Delete assignment
router.delete('/:id', async (req, res, next) => {
  try {
    if (!req.user?.uid) {
      throw createError('User not authenticated', 401);
    }

    const assignmentId = req.params.id;

    // Get the assignment first to check ownership
    const firestoreService = new FirestoreService();
    const assignment = await firestoreService.getAssignmentById(assignmentId);
    
    if (!assignment) {
      throw createError('Assignment not found', 404);
    }

    if (assignment.userId !== req.user.uid) {
      throw createError('Access denied', 403);
    }

    await firestoreService.deleteAssignment(assignmentId);

    res.status(200).json({
      success: true,
      message: 'Assignment deleted successfully'
    });

  } catch (error: any) {
    console.error('Delete assignment error:', error);
    next(error);
  }
});


export default router;
