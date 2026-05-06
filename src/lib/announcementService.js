import { db } from './firebase';
import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  query,
  orderBy,
  where,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';

const COLLECTION_NAME = 'announcements';
const SUBMISSIONS_COLLECTION = 'announcement_submissions';

export const announcementService = {
  // Get all announcements
  async getAllAnnouncements() {
    try {
      const q = query(collection(db, COLLECTION_NAME), orderBy('startTime', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        startTime: doc.data().startTime?.toDate(),
        endTime: doc.data().endTime?.toDate()
      }));
    } catch (error) {
      console.error("Error fetching announcements:", error);
      throw error;
    }
  },

  // Get single announcement
  async getAnnouncementById(id) {
    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ...data,
          startTime: data.startTime?.toDate(),
          endTime: data.endTime?.toDate()
        };
      }
      return null;
    } catch (error) {
      console.error("Error fetching announcement:", error);
      throw error;
    }
  },

  // Create announcement
  async createAnnouncement(data) {
    try {
      const formattedData = {
        ...data,
        startTime: Timestamp.fromDate(new Date(data.startTime)),
        endTime: Timestamp.fromDate(new Date(data.endTime)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      const docRef = await addDoc(collection(db, COLLECTION_NAME), formattedData);
      return docRef.id;
    } catch (error) {
      console.error("Error creating announcement:", error);
      throw error;
    }
  },

  // Update announcement
  async updateAnnouncement(id, data) {
    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      const formattedData = {
        ...data,
        updatedAt: serverTimestamp()
      };
      if (data.startTime) formattedData.startTime = Timestamp.fromDate(new Date(data.startTime));
      if (data.endTime) formattedData.endTime = Timestamp.fromDate(new Date(data.endTime));
      
      await updateDoc(docRef, formattedData);
      return true;
    } catch (error) {
      console.error("Error updating announcement:", error);
      throw error;
    }
  },

  // Delete announcement
  async deleteAnnouncement(id) {
    try {
      await deleteDoc(doc(db, COLLECTION_NAME, id));
      return true;
    } catch (error) {
      console.error("Error deleting announcement:", error);
      throw error;
    }
  },

  // Toggle active status
  async toggleActiveStatus(id, currentStatus) {
    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      await updateDoc(docRef, { isActive: !currentStatus, updatedAt: serverTimestamp() });
      return true;
    } catch (error) {
      console.error("Error toggling status:", error);
      throw error;
    }
  },

  // Get submissions for an announcement
  async getSubmissions(announcementId) {
    try {
      const q = query(
        collection(db, SUBMISSIONS_COLLECTION),
        where('announcementId', '==', announcementId)
      );
      const snapshot = await getDocs(q);
      const submissions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        submittedAt: doc.data().submittedAt?.toDate()
      }));
      // Sort in descending order on the client to avoid needing a Firestore composite index
      return submissions.sort((a, b) => {
        const timeA = a.submittedAt ? a.submittedAt.getTime() : 0;
        const timeB = b.submittedAt ? b.submittedAt.getTime() : 0;
        return timeB - timeA;
      });
    } catch (error) {
      console.error("Error fetching submissions:", error);
      throw error;
    }
  }
};
