#define _GNU_SOURCE
#include <errno.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>
#include <dirent.h>

static long tid(void) { return syscall(SYS_gettid); }
static void ident(const char *label) {
  printf("%s pid=%ld ppid=%ld pgid=%ld sid=%ld tid=%ld\n", label,
         (long)getpid(), (long)getppid(), (long)getpgrp(),
         (long)getsid(0), tid());
}
static int wait_ok(pid_t child) {
  int status = 0;
  if (waitpid(child, &status, 0) < 0) { perror("waitpid"); return 1; }
  return WIFEXITED(status) && WEXITSTATUS(status) == 0 ? 0 : 1;
}
static int fork_demo(void) {
  int private_value = 42;
  pid_t child = fork();
  if (child < 0) { perror("fork"); return 1; }
  if (child == 0) {
    private_value = 99;
    ident("fork-child");
    printf("fork-child private_value=%d\n", private_value);
    sleep(1);
    _exit(0);
  }
  ident("fork-parent");
  int result = wait_ok(child);
  printf("fork-parent private_value=%d child=%ld\n", private_value, (long)child);
  return result || private_value != 42;
}
static int exec_demo(void) {
  pid_t child = fork();
  if (child < 0) { perror("fork"); return 1; }
  if (child == 0) {
    ident("before-exec");
    fflush(stdout);
    execl("/proc/self/exe", "identity", "exec-target", (char *)NULL);
    perror("execl");
    _exit(127);
  }
  return wait_ok(child);
}
static atomic_int shared_count;
static pthread_barrier_t barrier;
static void *worker(void *arg) {
  long index = (long)arg;
  atomic_fetch_add(&shared_count, 1);
  pthread_barrier_wait(&barrier);
  printf("thread-worker-%ld tid=%ld tgid=%ld\n", index, tid(), (long)getpid());
  sleep(2);
  return NULL;
}
static int threads_demo(void) {
  pthread_t workers[3];
  atomic_init(&shared_count, 0);
  if (pthread_barrier_init(&barrier, NULL, 4)) return 1;
  for (long i = 0; i < 3; ++i) {
    if (pthread_create(&workers[i], NULL, worker, (void *)i)) return 2;
  }
  pthread_barrier_wait(&barrier);
  ident("thread-leader");
  DIR *dir = opendir("/proc/self/task");
  if (!dir) { perror("opendir"); return 3; }
  int count = 0;
  struct dirent *entry;
  while ((entry = readdir(dir))) if (entry->d_name[0] != '.') ++count;
  closedir(dir);
  printf("thread-task-count=%d shared-counter=%d\n", count, atomic_load(&shared_count));
  for (int i = 0; i < 3; ++i) pthread_join(workers[i], NULL);
  pthread_barrier_destroy(&barrier);
  return count == 4 && atomic_load(&shared_count) == 3 ? 0 : 4;
}
static int reparent_demo(void) {
  if (prctl(PR_SET_CHILD_SUBREAPER, 1) < 0) { perror("subreaper"); return 2; }
  int ready[2];
  if (pipe(ready) < 0) { perror("pipe"); return 3; }
  ident("subreaper-watcher");
  pid_t middle = fork();
  if (middle < 0) { perror("fork-middle"); return 4; }
  if (middle == 0) {
    pid_t grandchild = fork();
    if (grandchild < 0) _exit(5);
    if (grandchild == 0) {
      close(ready[0]);
      ident("grandchild-before");
      write(ready[1], "r", 1);
      close(ready[1]);
      sleep(1);
      ident("grandchild-after");
      _exit(0);
    }
    close(ready[1]);
    char signal_byte;
    if (read(ready[0], &signal_byte, 1) != 1) _exit(6);
    close(ready[0]);
    ident("intermediate-parent");
    _exit(0);
  }
  close(ready[0]); close(ready[1]);
  int first = wait_ok(middle);
  int status = 0;
  pid_t adopted = waitpid(-1, &status, 0);
  printf("subreaper-reaped-grandchild=%ld\n", (long)adopted);
  return first || adopted < 0 || !WIFEXITED(status) || WEXITSTATUS(status) != 0;
}
int main(int argc, char **argv) {
  setbuf(stdout, NULL);
  if (argc != 2) { fprintf(stderr,"usage: identity fork|exec|exec-target|threads|reparent\n"); return 64; }
  if (!strcmp(argv[1], "fork")) return fork_demo();
  if (!strcmp(argv[1], "exec")) return exec_demo();
  if (!strcmp(argv[1], "exec-target")) { ident("after-exec"); return 0; }
  if (!strcmp(argv[1], "threads")) return threads_demo();
  if (!strcmp(argv[1], "reparent")) return reparent_demo();
  return 64;
}
