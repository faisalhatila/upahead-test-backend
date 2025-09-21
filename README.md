# Thomas Upahead Backend

A Node.js Express TypeScript backend API for managing tasks with Firebase authentication and Firestore database integration. This is an enhanced todo list application with AI-powered features.

## Features

- 🔐 Firebase Authentication integration
- 📊 CSV/Excel file upload and processing
- 🗄️ Firestore database integration
- ✅ Data validation and error handling
- 🚀 TypeScript support
- 📝 Comprehensive API endpoints
- 🤖 AI-powered task creation from natural language
- 💬 AI-generated motivational messages for tasks
- ⏱️ Rate limiting for AI features

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Firebase project with Firestore enabled
- Firebase service account credentials

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd thomas-upahead-backend
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp env.example .env
```

4. Configure your `.env` file with your Firebase credentials:
```env
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY_ID=your-private-key-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour-private-key\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=your-client-email
FIREBASE_CLIENT_ID=your-client-id
FIREBASE_AUTH_URI=https://accounts.google.com/o/oauth2/auth
FIREBASE_TOKEN_URI=https://oauth2.googleapis.com/token

PORT=3000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

## Development

Start the development server:
```bash
npm run dev
```

Build for production:
```bash
npm run build
npm start
```

## API Endpoints

### Authentication
All endpoints require Firebase authentication. Include the Firebase ID token in the Authorization header:
```
Authorization: Bearer <firebase-id-token>
```

### Assignment Management

#### Upload CSV/Excel File
```
POST /api/assignments/upload
Content-Type: multipart/form-data

Form data:
- file: CSV or Excel file (.csv, .xlsx, .xls)
```

**Required CSV/Excel columns:**
- `issueDate` (string, required)
- `dueDate` (string, required) 
- `title` (string, required)
- `description` (string, optional)
- `completed` (boolean/string, optional - null/empty treated as false)
- `important` (boolean/string, optional - null/empty treated as false)

#### Get User Assignments
```
GET /api/assignments?limit=100
```

#### Get Assignment Statistics
```
GET /api/assignments/stats
```

#### Get Specific Assignment
```
GET /api/assignments/:id
```

#### Update Assignment
```
PUT /api/assignments/:id
Content-Type: application/json

{
  "completed": true,
  "description": "Updated description"
}
```

#### Delete Assignment
```
DELETE /api/assignments/:id
```

### AI Features

#### Create Task from Natural Language
```
POST /api/assignments/ai-create
Content-Type: application/json

{
  "prompt": "Create a task to review quarterly reports due next Friday"
}
```

**Rate Limiting:** 3 attempts per user, 24-hour cooldown after limit reached.

#### Get AI Rate Limit Status
```
GET /api/assignments/ai-status
```

#### Generate AI Motivational Message
```
GET /api/assignments/ai-message?title=Task Title&description=Optional Description
```

### Health Check
```
GET /health
```

## File Format

### CSV Example
```csv
issueDate,dueDate,title,description,completed,important
2024-01-15,2024-01-30,Algebra Homework,Solve equations,false,true
2024-01-16,2024-02-01,Lab Report,Write experiment results,true,false
```

### Excel Example
Same column structure as CSV, with headers in the first row.

## Data Structure

Tasks are stored in Firestore with the following structure:
```typescript
{
  issueDate: Date,
  dueDate: Date,
  title: string,
  description: string,
  completed: boolean,
  important: boolean,
  tags: string[],
  userId: string,
  createdAt: Date
}
```

## Error Handling

The API returns structured error responses:
```json
{
  "error": {
    "message": "Error description",
    "statusCode": 400,
    "timestamp": "2024-01-15T10:30:00.000Z",
    "path": "/api/assignments/upload",
    "method": "POST"
  }
}
```

## Validation

- File size limit: 10MB
- Supported file types: .csv, .xlsx, .xls
- Required fields validation
- Date format validation
- Boolean value parsing (true/false, 1/0, yes/no)

## Security

- Firebase Authentication required for all endpoints
- CORS configuration
- Helmet security headers
- File type validation
- User ownership validation for assignments

## Testing

Run tests:
```bash
npm test
```

## Deployment

1. Build the project:
```bash
npm run build
```

2. Set production environment variables
3. Deploy to your preferred platform (Heroku, AWS, Google Cloud, etc.)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License
