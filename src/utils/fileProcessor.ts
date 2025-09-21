import * as XLSX from 'xlsx';
import csv from 'csv-parser';
import { Readable } from 'stream';
import { AssignmentData, CSVRow, FileProcessingResult, ProcessedAssignment, ValidationError } from '../types/assignment';
import { validateAssignmentRow, validateFileHeaders } from './validation';

// Normalize header names (convert snake_case to camelCase)
const normalizeHeader = (header: string): string => {
  return header.toLowerCase().replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
};

// Normalize row data to use camelCase keys
const normalizeRowData = (row: any, headers: string[]): any => {
  const normalizedRow: any = {};
  headers.forEach(header => {
    const normalizedKey = normalizeHeader(header);
    normalizedRow[normalizedKey] = row[header];
  });
  return normalizedRow;
};

// Process CSV file
export const processCSVFile = async (
  buffer: Buffer,
  userId: string
): Promise<FileProcessingResult> => {
  return new Promise((resolve, reject) => {
    const results: ProcessedAssignment[] = [];
    const errors: ValidationError[] = [];
    let rowIndex = 0;
    let headers: string[] = [];

    const stream = Readable.from(buffer.toString());
    
    stream
      .pipe(csv())
      .on('headers', (headerList: string[]) => {
        headers = headerList;
        const headerErrors = validateFileHeaders(headers);
        if (headerErrors.length > 0) {
          errors.push(...headerErrors);
        }
      })
      .on('data', (row: CSVRow) => {
        if (errors.length === 0) { // Only process rows if headers are valid
          // Normalize the row data to use camelCase keys
          const normalizedRow = normalizeRowData(row, headers);
          const { assignment, errors: rowErrors } = validateAssignmentRow(normalizedRow, rowIndex, userId);
          
          if (assignment) {
            results.push(assignment);
          } else {
            errors.push(...rowErrors);
          }
        }
        rowIndex++;
      })
      .on('end', () => {
        resolve({
          success: errors.length === 0,
          totalRows: rowIndex,
          validRows: results.length,
          invalidRows: errors.length,
          errors,
          assignments: results
        });
      })
      .on('error', (error) => {
        reject(new Error(`CSV processing error: ${error.message}`));
      });
  });
};

// Process Excel file
export const processExcelFile = async (
  buffer: Buffer,
  userId: string
): Promise<FileProcessingResult> => {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    
    if (!sheetName) {
      throw new Error('No worksheets found in the Excel file');
    }

    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    if (jsonData.length === 0) {
      throw new Error('Excel file is empty');
    }

    // Extract headers from first row
    const headers = jsonData[0] as string[];
    const headerErrors = validateFileHeaders(headers);
    
    if (headerErrors.length > 0) {
      return {
        success: false,
        totalRows: jsonData.length - 1,
        validRows: 0,
        invalidRows: headerErrors.length,
        errors: headerErrors,
        assignments: []
      };
    }

    // Process data rows
    const results: ProcessedAssignment[] = [];
    const errors: ValidationError[] = [];

    for (let i = 1; i < jsonData.length; i++) {
      const row = jsonData[i];
      
      // Convert array to object using headers
      const rowObject: any = {};
      headers.forEach((header, index) => {
        rowObject[header] = row[index] || '';
      });

      // Normalize the row data to use camelCase keys
      const normalizedRow = normalizeRowData(rowObject, headers);
      const { assignment, errors: rowErrors } = validateAssignmentRow(normalizedRow, i - 1, userId);
      
      if (assignment) {
        results.push(assignment);
      } else {
        errors.push(...rowErrors);
      }
    }

    return {
      success: errors.length === 0,
      totalRows: jsonData.length - 1,
      validRows: results.length,
      invalidRows: errors.length,
      errors,
      assignments: results
    };

  } catch (error: any) {
    throw new Error(`Excel processing error: ${error.message}`);
  }
};

// Main file processor function
export const processFile = async (
  buffer: Buffer,
  originalName: string,
  userId: string
): Promise<FileProcessingResult> => {
  const fileExtension = originalName.toLowerCase().split('.').pop();
  
  switch (fileExtension) {
    case 'csv':
      return processCSVFile(buffer, userId);
    case 'xlsx':
    case 'xls':
      return processExcelFile(buffer, userId);
    default:
      throw new Error(`Unsupported file type: ${fileExtension}. Supported types: csv, xlsx, xls`);
  }
};
