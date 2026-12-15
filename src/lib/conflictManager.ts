import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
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
  status: 'pending' | 'resolved' | 'auto-resolved';
  resolution?: 'local' | 'remote' | 'merged';
  autoResolved?: boolean;
}

export type AutoResolveRule = 'manual' | 'prefer-local' | 'prefer-remote' | 'prefer-newest' | 'prefer-oldest';

export interface AutoResolveSettings {
  globalRule: AutoResolveRule;
  dataTypeRules: Record<string, AutoResolveRule>;
  enabled: boolean;
}

const STORAGE_KEY = 'bazar-sahara-conflicts';
const SETTINGS_KEY = 'bazar-sahara-conflict-settings';
const MAX_CONFLICTS = 50;

type ConflictListener = () => void;

const DEFAULT_SETTINGS: AutoResolveSettings = {
  globalRule: 'manual',
  dataTypeRules: {},
  enabled: false,
};

class ConflictManager {
  private conflicts: ConflictRecord[] = [];
  private listeners = new Set<ConflictListener>();
  private settings: AutoResolveSettings = DEFAULT_SETTINGS;

  constructor() {
    window.addEventListener("store-context-changed", () => { this.conflicts = []; this.settings = { ...DEFAULT_SETTINGS }; this.loadFromStorage(); this.loadSettings(); });
    this.loadFromStorage();
    this.loadSettings();
  }

  private loadFromStorage() {
    try {
      const stored = storeDeviceStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.conflicts = JSON.parse(stored);
      }
    } catch (error) {
      console.warn('Failed to load conflicts:', error);
    }
  }

  private saveToStorage() {
    try {
      storeDeviceStorage.setItem(STORAGE_KEY, JSON.stringify(this.conflicts.slice(0, MAX_CONFLICTS)));
    } catch (error) {
      console.warn('Failed to save conflicts:', error);
    }
  }

  private loadSettings() {
    try {
      const stored = storeDeviceStorage.getItem(SETTINGS_KEY);
      if (stored) {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
      }
    } catch (error) {
      console.warn('Failed to load conflict settings:', error);
    }
  }

  private saveSettings() {
    try {
      storeDeviceStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch (error) {
      console.warn('Failed to save conflict settings:', error);
    }
  }

  getSettings(): AutoResolveSettings {
    return { ...this.settings };
  }

  updateSettings(newSettings: Partial<AutoResolveSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    this.saveSettings();
    this.notifyListeners();
  }

  setDataTypeRule(dataType: string, rule: AutoResolveRule) {
    this.settings.dataTypeRules = {
      ...this.settings.dataTypeRules,
      [dataType]: rule,
    };
    this.saveSettings();
    this.notifyListeners();
  }

  private getRuleForDataType(dataType: string): AutoResolveRule {
    return this.settings.dataTypeRules[dataType] || this.settings.globalRule;
  }

  private shouldAutoResolve(dataType: string): boolean {
    if (!this.settings.enabled) return false;
    const rule = this.getRuleForDataType(dataType);
    return rule !== 'manual';
  }

  private autoResolveConflict(conflict: ConflictRecord): 'local' | 'remote' | null {
    const rule = this.getRuleForDataType(conflict.dataType);
    
    switch (rule) {
      case 'prefer-local':
        return 'local';
      case 'prefer-remote':
        return 'remote';
      case 'prefer-newest': {
        const localTime = new Date(conflict.localUpdatedAt).getTime();
        const remoteTime = new Date(conflict.remoteUpdatedAt).getTime();
        return localTime >= remoteTime ? 'local' : 'remote';
      }
      case 'prefer-oldest': {
        const localTime = new Date(conflict.localUpdatedAt).getTime();
        const remoteTime = new Date(conflict.remoteUpdatedAt).getTime();
        return localTime <= remoteTime ? 'local' : 'remote';
      }
      default:
        return null;
    }
  }

  addConflict(
    recordId: string,
    dataType: string,
    localVersion: any,
    remoteVersion: any,
    remoteDeviceId: string
  ): ConflictRecord | null {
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

    // Check for auto-resolve
    if (this.shouldAutoResolve(dataType)) {
      const resolution = this.autoResolveConflict(conflict);
      if (resolution) {
        conflict.status = 'auto-resolved';
        conflict.resolution = resolution;
        conflict.autoResolved = true;
        this.conflicts.unshift(conflict);
        if (this.conflicts.length > MAX_CONFLICTS) {
          this.conflicts = this.conflicts.slice(0, MAX_CONFLICTS);
        }
        this.saveToStorage();
        this.notifyListeners();
        return conflict;
      }
    }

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

  autoResolveAllPending(): number {
    let resolved = 0;
    const pending = this.conflicts.filter(c => c.status === 'pending');
    
    for (const conflict of pending) {
      if (this.shouldAutoResolve(conflict.dataType)) {
        const resolution = this.autoResolveConflict(conflict);
        if (resolution) {
          conflict.status = 'auto-resolved';
          conflict.resolution = resolution;
          conflict.autoResolved = true;
          resolved++;
        }
      }
    }

    if (resolved > 0) {
      this.saveToStorage();
      this.notifyListeners();
    }

    return resolved;
  }

  getPendingConflicts(): ConflictRecord[] {
    return this.conflicts.filter(c => c.status === 'pending');
  }

  getAutoResolvedConflicts(): ConflictRecord[] {
    return this.conflicts.filter(c => c.status === 'auto-resolved');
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

  clearAutoResolvedConflicts() {
    this.conflicts = this.conflicts.filter(c => c.status !== 'auto-resolved');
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
