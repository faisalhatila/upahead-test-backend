import { getFirestore } from '../config/firebase';

interface RateLimitRecord {
  userId: string;
  attempts: number;
  lastAttempt: Date;
  isBlocked: boolean;
  blockExpiry?: Date | any;
}

export class RateLimitService {
  private db = getFirestore();
  private collectionName = 'ai_rate_limits';
  private maxAttempts = 3;
  private blockDurationHours = 24; // Block for 24 hours

  async checkRateLimit(userId: string): Promise<{
    allowed: boolean;
    remainingAttempts: number;
    resetTime?: Date;
    message?: string;
  }> {
    try {
      const docRef = this.db.collection(this.collectionName).doc(userId);
      const doc = await docRef.get();

      if (!doc.exists) {
        // First time user, allow
        return {
          allowed: true,
          remainingAttempts: this.maxAttempts
        };
      }

      const data = doc.data() as RateLimitRecord;
      const now = new Date();

      // Check if user is blocked and if block has expired
      if (data.isBlocked && data.blockExpiry) {
        const blockExpiryDate = data.blockExpiry instanceof Date ? data.blockExpiry : data.blockExpiry.toDate();
        if (now < blockExpiryDate) {
          return {
            allowed: false,
            remainingAttempts: 0,
            resetTime: blockExpiryDate,
            message: `AI service is temporarily disabled. Try again after ${blockExpiryDate.toLocaleString()}`
          };
        } else {
          // Block expired, reset user
          await this.resetUser(userId);
          return {
            allowed: true,
            remainingAttempts: this.maxAttempts
          };
        }
      }

      // Check if user has exceeded attempts
      if (data.attempts >= this.maxAttempts) {
        // Block the user
        const blockExpiry = new Date();
        blockExpiry.setHours(blockExpiry.getHours() + this.blockDurationHours);
        
        await docRef.update({
          isBlocked: true,
          blockExpiry: blockExpiry
        });

        return {
          allowed: false,
          remainingAttempts: 0,
          resetTime: blockExpiry,
          message: `AI service limit reached (${this.maxAttempts} attempts). Try again after ${blockExpiry.toLocaleString()}`
        };
      }

      // User has remaining attempts
      return {
        allowed: true,
        remainingAttempts: this.maxAttempts - data.attempts
      };

    } catch (error: any) {
      console.error('Rate limit check error:', error);
      // On error, allow the request (fail open)
      return {
        allowed: true,
        remainingAttempts: this.maxAttempts
      };
    }
  }

  async recordAttempt(userId: string): Promise<void> {
    try {
      const docRef = this.db.collection(this.collectionName).doc(userId);
      const doc = await docRef.get();

      if (!doc.exists) {
        // First attempt
        await docRef.set({
          userId: userId,
          attempts: 1,
          lastAttempt: new Date(),
          isBlocked: false
        });
      } else {
        // Increment attempts
        await docRef.update({
          attempts: (doc.data()?.attempts || 0) + 1,
          lastAttempt: new Date()
        });
      }
    } catch (error: any) {
      console.error('Rate limit record error:', error);
      // Don't throw error, just log it
    }
  }

  async resetUser(userId: string): Promise<void> {
    try {
      const docRef = this.db.collection(this.collectionName).doc(userId);
      await docRef.set({
        userId: userId,
        attempts: 0,
        lastAttempt: new Date(),
        isBlocked: false
      });
    } catch (error: any) {
      console.error('Rate limit reset error:', error);
    }
  }

  async getUserStatus(userId: string): Promise<{
    attempts: number;
    remainingAttempts: number;
    isBlocked: boolean;
    resetTime?: Date;
  }> {
    try {
      const docRef = this.db.collection(this.collectionName).doc(userId);
      const doc = await docRef.get();

      if (!doc.exists) {
        return {
          attempts: 0,
          remainingAttempts: this.maxAttempts,
          isBlocked: false
        };
      }

      const data = doc.data() as RateLimitRecord;
      const now = new Date();

      // Check if block has expired
      if (data.isBlocked && data.blockExpiry) {
        const blockExpiryDate = data.blockExpiry instanceof Date ? data.blockExpiry : data.blockExpiry.toDate();
        if (now >= blockExpiryDate) {
          await this.resetUser(userId);
          return {
            attempts: 0,
            remainingAttempts: this.maxAttempts,
            isBlocked: false
          };
        }
      }

      return {
        attempts: data.attempts,
        remainingAttempts: Math.max(0, this.maxAttempts - data.attempts),
        isBlocked: data.isBlocked,
        resetTime: data.blockExpiry instanceof Date ? data.blockExpiry : data.blockExpiry?.toDate()
      };
    } catch (error: any) {
      console.error('Get user status error:', error);
      return {
        attempts: 0,
        remainingAttempts: this.maxAttempts,
        isBlocked: false
      };
    }
  }
}
