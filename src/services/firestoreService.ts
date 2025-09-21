import { getFirestore } from '../config/firebase';
import { ProcessedAssignment } from '../types/assignment';

const COLLECTION_NAME = 'tasks';

export class FirestoreService {
  private get db() {
    return getFirestore();
  }

  // Save a single assignment
  async saveAssignment(assignment: ProcessedAssignment): Promise<string> {
    try {
      const docRef = await this.db.collection(COLLECTION_NAME).add({
        ...assignment,
        issueDate: assignment.issueDate,
        dueDate: assignment.dueDate,
        createdAt: assignment.createdAt
      });
      
      console.log(`✅ Assignment saved with ID: ${docRef.id}`);
      return docRef.id;
    } catch (error: any) {
      console.error('❌ Error saving assignment:', error);
      throw new Error(`Failed to save assignment: ${error.message}`);
    }
  }

  // Save multiple assignments in batch
  async saveAssignmentsBatch(assignments: ProcessedAssignment[]): Promise<string[]> {
    if (assignments.length === 0) {
      return [];
    }

    const batch = this.db.batch();
    const docRefs: string[] = [];

    try {
      assignments.forEach(assignment => {
        const docRef = this.db.collection(COLLECTION_NAME).doc();
        docRefs.push(docRef.id);
        
        batch.set(docRef, {
          ...assignment,
          issueDate: assignment.issueDate,
          dueDate: assignment.dueDate,
          createdAt: assignment.createdAt
        });
      });

      await batch.commit();
      console.log(`✅ Batch saved ${assignments.length} assignments`);
      return docRefs;
    } catch (error: any) {
      console.error('❌ Error saving assignments batch:', error);
      throw new Error(`Failed to save assignments batch: ${error.message}`);
    }
  }

  // Get assignments for a specific user
  async getUserAssignments(userId: string, limit: number = 100): Promise<any[]> {
    try {
      const snapshot = await this.db
        .collection(COLLECTION_NAME)
        .where('userId', '==', userId)
        .limit(limit)
        .get();

      const assignments = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Sort by createdAt in memory (since we can't use orderBy without composite index)
      assignments.sort((a: any, b: any) => {
        const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
        const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
        return dateB.getTime() - dateA.getTime(); // Descending order
      });

      console.log(`📊 Retrieved ${assignments.length} assignments for user: ${userId}`);
      return assignments;
    } catch (error: any) {
      console.error('❌ Error retrieving user assignments:', error);
      throw new Error(`Failed to retrieve assignments: ${error.message}`);
    }
  }

  // Get assignment by ID
  async getAssignmentById(assignmentId: string): Promise<any | null> {
    try {
      const doc = await this.db.collection(COLLECTION_NAME).doc(assignmentId).get();
      
      if (!doc.exists) {
        return null;
      }

      return {
        id: doc.id,
        ...doc.data()
      };
    } catch (error: any) {
      console.error('❌ Error retrieving assignment:', error);
      throw new Error(`Failed to retrieve assignment: ${error.message}`);
    }
  }

  // Update assignment
  async updateAssignment(assignmentId: string, updates: Partial<ProcessedAssignment>): Promise<void> {
    try {
      await this.db.collection(COLLECTION_NAME).doc(assignmentId).update(updates);
      console.log(`✅ Assignment updated: ${assignmentId}`);
    } catch (error: any) {
      console.error('❌ Error updating assignment:', error);
      throw new Error(`Failed to update assignment: ${error.message}`);
    }
  }

  // Delete assignment
  async deleteAssignment(assignmentId: string): Promise<void> {
    try {
      await this.db.collection(COLLECTION_NAME).doc(assignmentId).delete();
      console.log(`✅ Assignment deleted: ${assignmentId}`);
    } catch (error: any) {
      console.error('❌ Error deleting assignment:', error);
      throw new Error(`Failed to delete assignment: ${error.message}`);
    }
  }

  // Get assignment statistics for a user
  async getUserAssignmentStats(userId: string): Promise<{
    total: number;
    completed: number;
    pending: number;
    overdue: number;
  }> {
    try {
      const snapshot = await this.db
        .collection(COLLECTION_NAME)
        .where('userId', '==', userId)
        .get();

      const now = new Date();
      let total = 0;
      let completed = 0;
      let pending = 0;
      let overdue = 0;

      snapshot.docs.forEach(doc => {
        const data = doc.data();
        total++;
        
        if (data.completed) {
          completed++;
        } else {
          pending++;
          if (data.dueDate && data.dueDate.toDate() < now) {
            overdue++;
          }
        }
      });

      return { total, completed, pending, overdue };
    } catch (error: any) {
      console.error('❌ Error getting assignment stats:', error);
      throw new Error(`Failed to get assignment statistics: ${error.message}`);
    }
  }
}
