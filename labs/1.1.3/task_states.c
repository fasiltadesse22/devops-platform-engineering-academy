#define _GNU_SOURCE
#include <errno.h>
#include <pthread.h>
#include <sched.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>
#include <sys/syscall.h>

static double stamp(clockid_t kind) {
  struct timespec t;
  clock_gettime(kind,&t);
  return t.tv_sec+t.tv_nsec/1.0e9;
}
static long tid(void) { return syscall(SYS_gettid); }
static void nap(double seconds) {
  struct timespec t={(time_t)seconds,(long)((seconds-(time_t)seconds)*1e9)};
  while(nanosleep(&t,&t)<0 && errno==EINTR){}
}
static void burn(double seconds) {
  double end=stamp(CLOCK_MONOTONIC)+seconds;
  volatile unsigned long x=0;
  while(stamp(CLOCK_MONOTONIC)<end) x=x*1664525u+1013904223u;
  (void)x;
}
static void report(const char *name,double wall,double cpu,
                   struct rusage before,struct rusage after) {
  printf("%s pid=%ld tid=%ld wall_ms=%.2f cpu_ms=%.2f voluntary_delta=%ld involuntary_delta=%ld\n",
         name,(long)getpid(),tid(),wall*1000,cpu*1000,
         after.ru_nvcsw-before.ru_nvcsw,
         after.ru_nivcsw-before.ru_nivcsw);
}
static void measured(const char *name,int cpu_bound,double seconds) {
  struct rusage before,after;getrusage(RUSAGE_THREAD,&before);
  double w=stamp(CLOCK_MONOTONIC), c=stamp(CLOCK_THREAD_CPUTIME_ID);
  if(cpu_bound) burn(seconds); else nap(seconds);
  double wall=stamp(CLOCK_MONOTONIC)-w, cpu=stamp(CLOCK_THREAD_CPUTIME_ID)-c;
  getrusage(RUSAGE_THREAD,&after);report(name,wall,cpu,before,after);
}
static int pipe_mode(void) {
  int fds[2];if(pipe(fds))return 10;
  pid_t child=fork();if(child<0)return 11;
  if(!child){
    close(fds[1]);struct rusage b,a;getrusage(RUSAGE_THREAD,&b);
    double w=stamp(CLOCK_MONOTONIC),c=stamp(CLOCK_THREAD_CPUTIME_ID);
    char token=0;ssize_t n=read(fds[0],&token,1);
    double wall=stamp(CLOCK_MONOTONIC)-w,cpu=stamp(CLOCK_THREAD_CPUTIME_ID)-c;
    getrusage(RUSAGE_THREAD,&a);report("pipe-wait",wall,cpu,b,a);
    close(fds[0]);_exit(n==1&&token=='x'?0:12);
  }
  close(fds[0]);nap(.31);write(fds[1],"x",1);close(fds[1]);
  int status;waitpid(child,&status,0);
  return WIFEXITED(status)?WEXITSTATUS(status):13;
}
static int contention(void) {
  cpu_set_t allowed;CPU_ZERO(&allowed);
  if(sched_getaffinity(0,sizeof(allowed),&allowed))return 20;
  int first=-1;
  for(int k=0;k<CPU_SETSIZE;k++)if(CPU_ISSET(k,&allowed)){first=k;break;}
  if(first<0)return 21;
  cpu_set_t one;CPU_ZERO(&one);CPU_SET(first,&one);
  printf("contention affinity_cpu=%d workers=2 duration_limit_ms=500\n",first);
  for(int i=0;i<2;i++){
    pid_t p=fork();if(p<0)return 22;
    if(!p){
      if(sched_setaffinity(0,sizeof(one),&one)){perror("sched_setaffinity");_exit(23);}
      measured(i==0?"contended-A":"contended-B",1,.45);
      _exit(0);
    }
  }
  int success=1;
  for(int i=0;i<2;i++){
    int status=0;wait(&status);
    if(!WIFEXITED(status)||WEXITSTATUS(status)!=0)success=0;
  }
  return success?0:24;
}
static int shared_pipe[2];
static void *cpu_thread(void *unused) {
  (void)unused;measured("thread-cpu",1,.42);return NULL;
}
static void *sleep_thread(void *unused) {
  (void)unused;measured("thread-sleep",0,.52);return NULL;
}
static void *reader_thread(void *unused) {
  (void)unused;char x;
  struct rusage b,a;getrusage(RUSAGE_THREAD,&b);
  double w=stamp(CLOCK_MONOTONIC),c=stamp(CLOCK_THREAD_CPUTIME_ID);
  ssize_t n=read(shared_pipe[0],&x,1);
  double wall=stamp(CLOCK_MONOTONIC)-w,cpu=stamp(CLOCK_THREAD_CPUTIME_ID)-c;
  getrusage(RUSAGE_THREAD,&a);report("thread-pipe",wall,cpu,b,a);
  return n==1?NULL:(void*)1;
}
static int threads_mode(void) {
  if(pipe(shared_pipe))return 30;
  pthread_t workers[3];
  if(pthread_create(&workers[0],NULL,cpu_thread,NULL))return 31;
  if(pthread_create(&workers[1],NULL,sleep_thread,NULL))return 32;
  if(pthread_create(&workers[2],NULL,reader_thread,NULL))return 33;
  printf("thread-observe pid=%ld leader_tid=%ld workers=3\n",(long)getpid(),tid());
  nap(.31);write(shared_pipe[1],"x",1);
  for(int i=0;i<3;i++)pthread_join(workers[i],NULL);
  close(shared_pipe[0]);close(shared_pipe[1]);return 0;
}
int main(int argc,char **argv) {
  setbuf(stdout,NULL);
  if(argc<2){fprintf(stderr,"usage: task_states cpu|sleep|pipe|contend|threads|latency-cpu|latency-wait\n");return 64;}
  if(!strcmp(argv[1],"cpu")){measured("cpu-bound",1,.48);return 0;}
  if(!strcmp(argv[1],"sleep")){measured("timer-sleep",0,.48);return 0;}
  if(!strcmp(argv[1],"pipe"))return pipe_mode();
  if(!strcmp(argv[1],"contend"))return contention();
  if(!strcmp(argv[1],"threads"))return threads_mode();
  if(!strcmp(argv[1],"latency-cpu")){measured("response-cpu",1,.22);return 0;}
  if(!strcmp(argv[1],"latency-wait")){measured("response-wait",0,.22);return 0;}
  return 64;
}
