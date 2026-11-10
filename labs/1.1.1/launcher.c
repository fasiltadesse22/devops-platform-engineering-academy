#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
#include <unistd.h>
int main(int argc, char **argv) {
  if (argc < 2) { fprintf(stderr, "usage: launcher FILE\n"); return 64; }
  char *new_args[] = {argv[1], "hello-from-exec", NULL};
  char *new_env[] = {"DEMO_TOKEN=lab-only-value", "PATH=/usr/bin:/bin", NULL};
  printf("launcher: pid=%ld, execve target=%s\n", (long)getpid(), argv[1]);
  fflush(stdout);
  execve(argv[1], new_args, new_env);
  fprintf(stderr, "launcher: execve failed errno=%d (%s)\n", errno, strerror(errno));
  return 100;
}
