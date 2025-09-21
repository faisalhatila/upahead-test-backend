import OpenAI from 'openai';
import { ProcessedAssignment } from '../types/assignment';

export class AIService {
  private openai: OpenAI;

  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }
    
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  async parsePromptToTask(prompt: string, userId: string): Promise<ProcessedAssignment> {
    try {
      const systemPrompt = `You are a task creation assistant. Parse the user's natural language prompt and extract task information.

Return a JSON object with the following structure:
{
  "issueDate": "YYYY-MM-DD",
  "dueDate": "YYYY-MM-DD", 
  "title": "string",
  "description": "string",
  "completed": boolean,
  "important": boolean
}

Rules:
1. issueDate: If user provides a specific date, use that date. Otherwise, use today's date (${new Date().toISOString().split('T')[0]})
2. dueDate: Must ALWAYS be greater than issueDate. Calculate from the prompt relative to issueDate
3. If dueDate would be less than or equal to issueDate, set it to 1 day after issueDate
4. title should be a concise summary of the task
5. description should be the detailed task description from the prompt
6. completed should always be false for new tasks
7. important should be true if the user mentions it's important, urgent, or priority
8. If no due date is mentioned, set it to 7 days from issueDate
9. If no title is mentioned, create one based on the description

Examples:
- "Task due in 3 days" with issueDate today → dueDate = 3 days from today
- "Task due yesterday" with issueDate today → dueDate = tomorrow (1 day after today)
- "Task due today" with issueDate today → dueDate = tomorrow (1 day after today)

Only return the JSON object, no other text.`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 500
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      // Parse the JSON response
      const taskData = JSON.parse(content);

      // Validate and create the task object
      const issueDate = new Date(taskData.issueDate);
      let dueDate = new Date(taskData.dueDate);
      
      // Ensure dueDate is always greater than issueDate
      if (dueDate <= issueDate) {
        dueDate = new Date(issueDate);
        dueDate.setDate(dueDate.getDate() + 1); // Set to 1 day after issueDate
      }

      const task: ProcessedAssignment = {
        issueDate: issueDate,
        dueDate: dueDate,
        title: taskData.title || 'Untitled Task',
        description: taskData.description || '',
        completed: false, // Always false for new tasks
        important: taskData.important || false,
        tags: [], // Default empty array
        userId: userId,
        createdAt: new Date()
      };

      return task;

    } catch (error: any) {
      console.error('AI parsing error:', error);
      throw new Error(`Failed to parse prompt: ${error.message}`);
    }
  }

  async generateTaskMessage(taskTitle: string, taskDescription?: string): Promise<string> {
    try {
      const systemPrompt = `You are a motivational assistant that generates fun, encouraging, and creative messages for tasks. 

Generate a short, engaging message (1-2 sentences) that could be one of the following:
- A fun fact related to the task
- A motivational message to encourage task completion
- A productivity tip based on the task type
- A creative, encouraging message

Keep it positive, light-hearted, and under 100 characters. Make it feel personal and encouraging.

Examples:
- "Did you know? Completing tasks releases dopamine - you're literally making yourself happier! 🎉"
- "Pro tip: Break this task into 25-minute chunks for maximum focus! ⏰"
- "You've got this! Every task completed is a step toward your goals! 💪"

Only return the message text, no quotes or extra formatting.`;

      const userPrompt = `Task: "${taskTitle}"${taskDescription ? `\nDescription: "${taskDescription}"` : ''}`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.8,
        max_tokens: 100
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      return content.trim();

    } catch (error: any) {
      console.error('AI message generation error:', error);
      // Return a fallback message if AI fails
      return "You're doing great! Keep up the amazing work! 🌟";
    }
  }

  private getDateDaysFromNow(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().split('T')[0];
  }
}
