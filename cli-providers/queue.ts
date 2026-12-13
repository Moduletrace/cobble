import { CliFailure } from "./response";

type Job = { start: () => void };
const queues = new Map<string, Job[]>();

// One queue per account (`accountKey`): separate subscriptions work in
// parallel. The head owns the slot until its process group has exited.
export function enqueue<T>(key: string, signal: AbortSignal, task: () => Promise<T>) {
    return new Promise<T>((resolve, reject) => {
        signal.throwIfAborted();
        const queue = queues.get(key) ?? [];
        if (queue.length >= 16) throw new CliFailure("busy");
        queues.set(key, queue);
        const cancel = () => {
            queue.splice(queue.indexOf(job), 1);
            reject(signal.reason);
        };
        const job = {
            async start() {
                signal.removeEventListener("abort", cancel);
                try {
                    signal.throwIfAborted();
                    resolve(await task());
                } catch (error) {
                    reject(error);
                } finally {
                    queue.shift();
                    queue[0]?.start();
                }
            },
        };
        queue.push(job);
        if (queue.length === 1) job.start();
        else signal.addEventListener("abort", cancel, { once: true });
    });
}
