import Joi from 'joi';
import { AssignmentData, ValidationError, ProcessedAssignment } from '../types/assignment';

// Joi schema for assignment data validation
const assignmentSchema = Joi.object({
  issueDate: Joi.string().required().messages({
    'string.empty': 'Issue date is required',
    'any.required': 'Issue date is required'
  }),
  dueDate: Joi.string().required().messages({
    'string.empty': 'Due date is required',
    'any.required': 'Due date is required'
  }),
  subject: Joi.string().required().messages({
    'string.empty': 'Subject is required',
    'any.required': 'Subject is required'
  }),
  title: Joi.string().required().messages({
    'string.empty': 'Title is required',
    'any.required': 'Title is required'
  }),
  description: Joi.string().allow('').optional(),
  completed: Joi.alternatives().try(
    Joi.boolean(),
    Joi.string().valid('true', 'false', 'TRUE', 'FALSE', '1', '0', 'yes', 'no', 'YES', 'NO'),
    Joi.any().valid(null, 'null', 'NULL', '')
  ).optional(),
  important: Joi.alternatives().try(
    Joi.boolean(),
    Joi.string().valid('true', 'false', 'TRUE', 'FALSE', '1', '0', 'yes', 'no', 'YES', 'NO'),
    Joi.any().valid(null, 'null', 'NULL', '')
  ).optional()
});

// Date validation function
const isValidDate = (dateString: string): boolean => {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
};

// Convert string boolean values to actual boolean
const parseBoolean = (value: any): boolean => {
  if (typeof value === 'boolean') return value;
  if (value === null || value === undefined || value === '') return false;
  
  const stringValue = String(value).toLowerCase();
  return ['true', '1', 'yes'].includes(stringValue);
};

// Validate and process a single assignment row
export const validateAssignmentRow = (
  row: any,
  rowIndex: number,
  userId: string
): { assignment: ProcessedAssignment | null; errors: ValidationError[] } => {
  const errors: ValidationError[] = [];

  // Validate using Joi schema
  const { error: joiError, value } = assignmentSchema.validate(row, {
    abortEarly: false,
    stripUnknown: true
  });

  if (joiError) {
    joiError.details.forEach(detail => {
      errors.push({
        row: rowIndex + 1,
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      });
    });
  }

  // Additional date validation
  if (value?.issueDate && !isValidDate(value.issueDate)) {
    errors.push({
      row: rowIndex + 1,
      field: 'issueDate',
      message: 'Invalid date format for issue date',
      value: value.issueDate
    });
  }

  if (value?.dueDate && !isValidDate(value.dueDate)) {
    errors.push({
      row: rowIndex + 1,
      field: 'dueDate',
      message: 'Invalid date format for due date',
      value: value.dueDate
    });
  }

  // If there are validation errors, return null assignment
  if (errors.length > 0) {
    return { assignment: null, errors };
  }

  // Process the validated data
  const assignment: ProcessedAssignment = {
    issueDate: new Date(value.issueDate),
    dueDate: new Date(value.dueDate),
    subject: value.subject.trim(),
    title: value.title.trim(),
    description: value.description?.trim() || '',
    completed: parseBoolean(value.completed),
    important: parseBoolean(value.important), // Parse from CSV/Excel or default to false
    tags: [], // Default empty array
    userId: userId,
    createdAt: new Date()
  };

  return { assignment, errors: [] };
};

// Normalize header names (convert snake_case to camelCase)
const normalizeHeader = (header: string): string => {
  return header.toLowerCase().replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
};

// Validate file headers
export const validateFileHeaders = (headers: string[]): ValidationError[] => {
  const errors: ValidationError[] = [];
  const requiredHeaders = ['issueDate', 'dueDate', 'subject', 'title'];
  const optionalHeaders = ['description', 'completed', 'important'];
  const allValidHeaders = [...requiredHeaders, ...optionalHeaders];

  // Normalize headers for comparison
  const normalizedHeaders = headers.map(normalizeHeader);

  // Check for required headers
  requiredHeaders.forEach(header => {
    if (!normalizedHeaders.includes(header)) {
      errors.push({
        row: 0,
        field: 'header',
        message: `Missing required column: ${header} (or ${header.replace(/([A-Z])/g, '_$1').toLowerCase()})`,
        value: headers
      });
    }
  });

  // Check for unknown headers
  headers.forEach(header => {
    const normalized = normalizeHeader(header);
    if (!allValidHeaders.includes(normalized)) {
      errors.push({
        row: 0,
        field: 'header',
        message: `Unknown column: ${header}`,
        value: header
      });
    }
  });

  return errors;
};
