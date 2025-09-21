#!/bin/bash

echo "🚀 Setting up Thomas Upahead Backend..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js (v16 or higher) first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ Node.js version 16 or higher is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp env.example .env
    echo "⚠️  Please update .env file with your Firebase credentials"
else
    echo "✅ .env file already exists"
fi

# Build the project
echo "🔨 Building TypeScript project..."
npm run build

echo "✅ Setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Update .env file with your Firebase credentials"
echo "2. Run 'npm run dev' to start the development server"
echo "3. Test the API endpoints using the provided sample CSV file"
echo ""
echo "🔗 API Documentation:"
echo "- Health check: GET http://localhost:3000/health"
echo "- Upload file: POST http://localhost:3000/api/assignments/upload"
echo "- Get assignments: GET http://localhost:3000/api/assignments"
echo ""
echo "📁 Sample CSV file available: sample-assignments.csv"
