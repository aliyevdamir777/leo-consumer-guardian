export class WorkerRPCClient {
  constructor(workerUrl = '/workers/guardian.worker.js', timeoutMs = 30000) {
    this.worker = new Worker(workerUrl);
    this.timeoutMs = timeoutMs;
    this.pending = new Map();
    this.onProgressCallback = null;

    this.worker.onmessage = (event) => {
      const { requestId, type, step, message, data, error } = event.data || {};
      if (type === 'PROGRESS') {
        if (this.onProgressCallback) this.onProgressCallback({ step, message });
        return;
      }

      const entry = this.pending.get(requestId);
      if (!entry) return;

      clearTimeout(entry.timer);
      this.pending.delete(requestId);

      if (type === 'ERROR') {
        entry.reject(new Error(error || 'Worker execution failed'));
      } else {
        entry.resolve(data);
      }
    };

    this.worker.onerror = (err) => {
      for (const [id, entry] of this.pending.entries()) {
        clearTimeout(entry.timer);
        entry.reject(new Error(err.message || 'Worker crashed'));
        this.pending.delete(id);
      }
    };
  }

  onProgress(cb) {
    this.onProgressCallback = cb;
  }

  auditContract(payload) {
    const requestId = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`Worker RPC timeout after ${this.timeoutMs}ms`));
      }, this.timeoutMs);

      this.pending.set(requestId, { resolve, reject, timer });
      this.worker.postMessage({
        requestId,
        action: 'AUDIT_CONTRACT',
        payload
      });
    });
  }
}
