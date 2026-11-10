public class JavaThreadIdentity {
  public static void main(String[] args) throws Exception {
    System.out.printf("java-process-pid=%d main-java-thread-id=%d%n",
        ProcessHandle.current().pid(), Thread.currentThread().getId());
    Thread[] workers = new Thread[2];
    for (int i = 0; i < workers.length; i++) {
      final int worker = i;
      workers[i] = new Thread(() -> {
        System.out.printf("java-worker-%d JavaThreadID=%d%n",
            worker, Thread.currentThread().getId());
        try { Thread.sleep(2200); }
        catch (InterruptedException ex) { Thread.currentThread().interrupt(); }
      }, "lab-worker-" + i);
      workers[i].start();
    }
    for (Thread worker : workers) worker.join();
  }
}
