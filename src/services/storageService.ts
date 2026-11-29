export class StorageService {
  private prefix = 'sneha_app_';

  public save<T>(key: string, data: T): void {
    try {
      localStorage.setItem(this.prefix + key, JSON.stringify(data));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }

  public load<T>(key: string, fallback: T): T {
    try {
      const item = localStorage.getItem(this.prefix + key);
      return item ? JSON.parse(item) : fallback;
    } catch (e) {
      console.warn('LocalStorage load failed:', e);
      return fallback;
    }
  }

  public clearAll(): void {
    try {
      const keys = Object.keys(localStorage);
      for (const k of keys) {
        if (k.startsWith(this.prefix)) {
          localStorage.removeItem(k);
        }
      }
    } catch (e) {
      console.warn('LocalStorage clear failed:', e);
    }
  }
}

export const storageService = new StorageService();
