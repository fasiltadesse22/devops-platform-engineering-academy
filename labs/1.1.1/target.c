#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <unistd.h>
#include <stdlib.h>
int main(int argc, char **argv) {
  char path[256];
  ssize_t n = readlink("/proc/self/exe", path, sizeof(path)-1);
  if (n >= 0) path[n] = '\0';
  printf("target: pid=%ld ppid=%ld argc=%d argv1=%s\n", (long)getpid(), (long)getppid(), argc, argc>1?argv[1]:"(none)");
  printf("target: exe=%s\n", n >= 0 ? path : "unavailable");
  printf("target: DEMO_TOKEN=%s\n", getenv("DEMO_TOKEN") ? getenv("DEMO_TOKEN") : "(unset)");
  fflush(stdout);
  sleep(4);
  return 7;
}
