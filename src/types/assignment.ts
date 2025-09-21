export interface AssignmentData {
  issueDate: string;
  dueDate: string;
  subject: string;
  title: string;
  description?: string;
  completed?: boolean | null;
}

export interface ProcessedAssignment {
  issueDate: Date;
  dueDate: Date;
  subject: string;
  title: string;
  description: string;
  completed: boolean;
  important: boolean;
  tags: string[];
  userId: string;
  createdAt: Date;
}

export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: any;
}

export interface FileProcessingResult {
  success: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: ValidationError[];
  assignments: ProcessedAssignment[];
}

export interface CSVRow {
  [key: string]: string | undefined;
}
