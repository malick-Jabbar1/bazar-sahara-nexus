// Conflict management for cross-device synchronization
export interface ConflictRecord {
  id: string;
  recordId: string;
  dataType: string;
  localVersion: any;
  remoteVersion: any;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  remoteDeviceId: string;
  detectedAt: string;
  status: 'pending' | 'resolved';
  resolution?: 'local' | 'remote' | 'merged';
}

const STORAGE_KEY = 'bazar-sahara-conflicts';
const MAX_CONFLICTS = 50;

type ConflictListener = () => void;

class ConflictManager {
  private conflicts: ConflictRecord[] = [];
  private listeners = new Set<ConflictListener>();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.conflicts = JSON.parse(stored);
      }
    } catch (error) {
      console.warn('Failed to load conflicts:', error);
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.conflicts.slice(0, MAX_CONFLICTS)));
    } catch (error) {
      console.warn('Failed to save conflicts:', error);
    }
  }

  addConflict(
    recordId: string,
    dataType: string,
    localVersion: any,
    remoteVersion: any,
    remoteDeviceId: string
  ): ConflictRecord {
    // Check if conflict already exists for this record
    const existing = this.conflicts.find(
      c => c.recordId === recordId && c.dataType === dataType && c.status === 'pending'
    );

    if (existing) {
      // Update existing conflict with new remote version
      existing.remoteVersion = remoteVersion;
      existing.remoteUpdatedAt = remoteVersion.updatedAt || new Date().toISOString();
      existing.detectedAt = new Date().toISOString();
      this.saveToStorage();
      this.notifyListeners();
      return existing;
    }

    const conflict: ConflictRecord = {
      id: `conflict-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      recordId,
      dataType,
      localVersion,
      remoteVersion,
      localUpdatedAt: localVersion.updatedAt || '1970-01-01',
      remoteUpdatedAt: remoteVersion.updatedAt || '1970-01-01',
      remoteDeviceId,
      detectedAt: new Date().toISOString(),
      status: 'pending',
    };

    this.conflicts.unshift(conflict);

    if (this.conflicts.length > MAX_CONFLICTS) {
      this.conflicts = this.conflicts.slice(0, MAX_CONFLICTS);
    }

    this.saveToStorage();
    this.notifyListeners();
    return conflict;
  }

  resolveConflict(conflictId: string, resolution: 'local' | 'remote' | 'merged', mergedData?: any): any {
    const conflict = this.conflicts.find(c => c.id === conflictId);
    if (!conflict) return null;

    conflict.status = 'resolved';
    conflict.resolution = resolution;

    let resolvedData: any;
    switch (resolution) {
      case 'local':
        resolvedData = conflict.localVersion;
        break;
      case 'remote':
        resolvedData = conflict.remoteVersion;
        break;
      case 'merged':
        resolvedData = mergedData || conflict.localVersion;
        break;
    }

    this.saveToStorage();
    this.notifyListeners();
    return { conflict, resolvedData };
  }

  getPendingConflicts(): ConflictRecord[] {
    return this.conflicts.filter(c => c.status === 'pending');
  }

  getAllConflicts(): ConflictRecord[] {
    return [...this.conflicts];
  }

  getConflictCount(): number {
    return this.conflicts.filter(c => c.status === 'pending').length;
  }

  dismissConflict(conflictId: string) {
    this.conflicts = this.conflicts.filter(c => c.id !== conflictId);
    this.saveToStorage();
    this.notifyListeners();
  }

  clearResolvedConflicts() {
    this.conflicts = this.conflicts.filter(c => c.status === 'pending');
    this.saveToStorage();
    this.notifyListeners();
  }

  subscribe(listener: ConflictListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach(listener => {
      try {
        listener();
      } catch (error) {
        console.error('Error in conflict listener:', error);
      }
    });
  }
}

export const conflictManager = new ConflictManager();
