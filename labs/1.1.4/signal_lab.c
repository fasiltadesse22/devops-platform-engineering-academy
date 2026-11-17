#define _GNU_SOURCE
#include <errno.h>
#include <pthread.h>
#include <signal.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static volatile sig_atomic_t noticed=0;
static void signal_notice(int sig) { noticed=sig; }
static void nap(long ms) {
 struct timespec t={ms/1000,(ms%1000)*1000000L};
 while(nanosleep(&t,&t)==-1&&errno==EINTR){}
}
static double clock_ms(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return t.tv_sec*1000.+t.tv_nsec/1000000.;}
static int status_report(const char *label,pid_t child,int options) {
 int status=0;pid_t observed=waitpid(child,&status,options);
 if(observed<0){perror("waitpid");return -1;}
 printf("%s child=%ld waitpid=%ld raw=0x%x exited=%d code=%d signaled=%d signal=%d stopped=%d stop_signal=%d continued=%d\n",
 label,(long)child,(long)observed,status,WIFEXITED(status),WIFEXITED(status)?WEXITSTATUS(status):-1,
 WIFSIGNALED(status),WIFSIGNALED(status)?WTERMSIG(status):-1,
 WIFSTOPPED(status),WIFSTOPPED(status)?WSTOPSIG(status):-1,
 WIFCONTINUED(status));
 return status;
}
static int send_and_observe(const char *label,int how,int request) {
 int pipefd[2];if(pipe(pipefd))return 10;
 double start=clock_ms();pid_t p=fork();if(p<0)return 11;
 if(p==0){
  close(pipefd[0]);
  noticed=0;
  if(how==1){struct sigaction sa={0};sa.sa_handler=signal_notice;sigemptyset(&sa.sa_mask);if(sigaction(SIGTERM,&sa,NULL))_exit(12);}
  if(how==2)signal(SIGTERM,SIG_IGN);
  if(write(pipefd[1],"R",1)!=1)_exit(13);
  close(pipefd[1]);
  if(how==1){while(!noticed)nap(10);printf("%s child=%ld handler_noticed=%d cleanup_in_main=yes\n",label,(long)getpid(),(int)noticed);_exit(0);}
  for(;;)pause();
 }
 close(pipefd[1]);char flag=0;if(read(pipefd[0],&flag,1)!=1){kill(p,SIGKILL);waitpid(p,NULL,0);return 14;}close(pipefd[0]);
 printf("%s target=%ld request_signal=%d start_ms=%.3f\n",label,(long)p,request,start);
 if(kill(p,request)){perror("kill");kill(p,SIGKILL);waitpid(p,NULL,0);return 15;}
 if(how==2){nap(160);int status=0;pid_t w=waitpid(p,&status,WNOHANG);printf("%s after_deadline_waitpid=%ld (0 means still alive)\n",label,(long)w);if(w!=0)return 16;if(kill(p,SIGKILL))return 17;}
 int status=status_report(label,p,0);double elapsed=clock_ms()-start;
 printf("%s parent_observed_elapsed_ms=%.2f\n",label,elapsed);
 if(status<0)return 18;
 if(how==1)return !(WIFEXITED(status)&&WEXITSTATUS(status)==0);
 if(how==2)return !(WIFSIGNALED(status)&&WTERMSIG(status)==SIGKILL);
 return !(WIFSIGNALED(status)&&WTERMSIG(status)==request);
}
static void *thread_signal_waiter(void *arg){
 (void)arg;
 sigset_t block;sigemptyset(&block);sigaddset(&block,SIGUSR2);
 int sig=0;int code=sigwait(&block,&sig);
 printf("thread-mask target_thread=%lu sigwait_code=%d accepted=%d\n",(unsigned long)pthread_self(),code,sig);
 return (void *)(long)(code==0&&sig==SIGUSR2?0:1);
}
static int mask_demo(void){
 sigset_t blocked,old,pending;sigemptyset(&blocked);sigaddset(&blocked,SIGUSR1);sigaddset(&blocked,SIGUSR2);
 if(pthread_sigmask(SIG_BLOCK,&blocked,&old))return 20;
 if(kill(getpid(),SIGUSR1))return 21;
 if(sigpending(&pending))return 22;
 printf("process-mask pid=%ld SIGUSR1_pending=%d\n",(long)getpid(),sigismember(&pending,SIGUSR1));
 sigset_t one;sigemptyset(&one);sigaddset(&one,SIGUSR1);int accepted=0;
 if(sigwait(&one,&accepted))return 23;
 printf("process-mask sigwait_accepted=%d pending_removed=yes\n",accepted);
 pthread_t thread;if(pthread_create(&thread,NULL,thread_signal_waiter,NULL))return 24;
 // Inherited blocking ensures SIGUSR2 remains pending until worker sigwait.
 if(pthread_kill(thread,SIGUSR2))return 25;
 void *result=NULL;if(pthread_join(thread,&result))return 26;
 pthread_sigmask(SIG_SETMASK,&old,NULL);
 return accepted==SIGUSR1&&result==NULL?0:27;
}
static int eintr_demo(bool restart){
 int data[2],sync[2];if(pipe(data)||pipe(sync))return 30;
 pid_t p=fork();if(p<0)return 31;
 if(p==0){
  close(data[1]);close(sync[0]);noticed=0;
  struct sigaction sa={0};sa.sa_handler=signal_notice;sigemptyset(&sa.sa_mask);sa.sa_flags=restart?SA_RESTART:0;
  if(sigaction(SIGUSR1,&sa,NULL))_exit(32);
  if(write(sync[1],"R",1)!=1)_exit(33);
  close(sync[1]);
  char value='?';errno=0;ssize_t n=read(data[0],&value,1);int saved=errno;
  printf("%s child=%ld read_return=%ld errno=%d handler_seen=%d byte=%c\n",restart?"restart":"eintr",(long)getpid(),(long)n,n<0?saved:0,(int)noticed,value);
  close(data[0]);_exit((noticed==SIGUSR1&&((restart&&n==1&&value=='x')||(!restart&&n<0&&saved==EINTR)))?0:34);
 }
 close(data[0]);close(sync[1]);char flag;if(read(sync[0],&flag,1)!=1)return 35;close(sync[0]);
 nap(55);if(kill(p,SIGUSR1))return 36;
 if(restart){nap(60);if(write(data[1],"x",1)!=1)return 37;}
 int status=status_report(restart?"restart":"eintr",p,0);
 close(data[1]);
 return WIFEXITED(status)&&WEXITSTATUS(status)==0?0:38;
}
static int exit_demo(void){
 const int kinds[4]={0,7,SIGTERM,SIGKILL};
 for(int i=0;i<4;i++){
  pid_t p=fork();if(p<0)return 40;
  if(p==0){if(i<2)_exit(kinds[i]);for(;;)pause();}
  if(i>=2){nap(35);if(kill(p,kinds[i]))return 41;}
  int status=status_report(i==0?"exit-zero":i==1?"exit-seven":i==2?"exit-term":"exit-kill",p,0);
  if(i<2&&(!WIFEXITED(status)||WEXITSTATUS(status)!=kinds[i]))return 42;
  if(i>=2&&(!WIFSIGNALED(status)||WTERMSIG(status)!=kinds[i]))return 43;
 }
 pid_t p=fork();if(p<0)return 44;
 if(p==0){raise(SIGSTOP);_exit(0);}
 int status=status_report("exit-stop",p,WUNTRACED);
 if(!WIFSTOPPED(status)||WSTOPSIG(status)!=SIGSTOP)return 45;
 if(kill(p,SIGCONT))return 46;
 status=status_report("exit-resume",p,0);
 return WIFEXITED(status)&&WEXITSTATUS(status)==0?0:47;
}
int main(int argc,char **argv){
 setbuf(stdout,NULL);
 if(argc!=2){fprintf(stderr,"usage: signal_lab term-default|term-handled|escalate|int-targeted|masks|eintr|restart|exits\n");return 64;}
 if(!strcmp(argv[1],"term-default"))return send_and_observe("term-default",0,SIGTERM);
 if(!strcmp(argv[1],"term-handled"))return send_and_observe("term-handled",1,SIGTERM);
 if(!strcmp(argv[1],"escalate"))return send_and_observe("escalate",2,SIGTERM);
 if(!strcmp(argv[1],"int-targeted"))return send_and_observe("int-targeted",0,SIGINT);
 if(!strcmp(argv[1],"masks"))return mask_demo();
 if(!strcmp(argv[1],"eintr"))return eintr_demo(false);
 if(!strcmp(argv[1],"restart"))return eintr_demo(true);
 if(!strcmp(argv[1],"exits"))return exit_demo();
 return 64;
}
