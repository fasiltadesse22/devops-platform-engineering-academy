#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static volatile sig_atomic_t notifications;
static void notice(int sig){(void)sig;notifications++;}
static void nap(int ms){struct timespec t={ms/1000,(ms%1000)*1000000L};while(nanosleep(&t,&t)<0&&errno==EINTR){}}
static int state(pid_t p,char *out,size_t size){
 char path[100],line[256];snprintf(path,sizeof(path),"/proc/%ld/status",(long)p);
 FILE *f=fopen(path,"r");if(!f)return -1;int found=-1;
 while(fgets(line,sizeof(line),f))if(!strncmp(line,"State:",6)){snprintf(out,size,"%s",line+6);found=0;break;}
 fclose(f);return found;
}
static long parent(pid_t p){
 char path[100],line[256];snprintf(path,sizeof(path),"/proc/%ld/status",(long)p);
 FILE *f=fopen(path,"r");if(!f)return -1;long pp=-1;
 while(fgets(line,sizeof(line),f))if(sscanf(line,"PPid:%ld",&pp)==1)break;
 fclose(f);return pp;
}
static int zombie(pid_t p){for(int n=0;n<180;n++){char s[100];if(state(p,s,sizeof(s))==0&&strchr(s,'Z'))return 0;nap(10);}return -1;}
static int collect(const char *tag,pid_t p,int code){
 int st=0;pid_t r;do{r=waitpid(p,&st,0);}while(r<0&&errno==EINTR);
 printf("%s child=%ld observed=%ld WIFEXITED=%d WEXITSTATUS=%d\n",tag,(long)p,(long)r,
        r>0&&WIFEXITED(st),r>0&&WIFEXITED(st)?WEXITSTATUS(st):-1);
 return r==p&&WIFEXITED(st)&&WEXITSTATUS(st)==code?0:1;
}
static int basic(void){
 pid_t p=fork();if(p<0)return 11;if(!p){printf("A-child PID=%ld PPID=%ld\n",(long)getpid(),(long)getppid());_exit(7);}
 int ok=collect("A-waitpid",p,7);char s[100];
 printf("A-after-reap proc_present=%d\n",state(p,s,sizeof(s))==0);return ok;
}
static int held(void){
 pid_t p=fork();if(p<0)return 21;if(!p)_exit(23);
 if(zombie(p)){kill(p,SIGKILL);waitpid(p,NULL,0);return 22;}
 char s[100]={0};state(p,s,sizeof(s));
 printf("B-before-wait PID=%ld PPID=%ld State=%s",(long)p,parent(p),s);
 int rc=kill(p,SIGKILL);state(p,s,sizeof(s));
 printf("B-kill-zombie attempted=%d state_after=%s",rc,s);
 int bad=!strchr(s,'Z');bad|=collect("B-reaped",p,23);
 printf("B-after-wait proc_present=%d\n",state(p,s,sizeof(s))==0);
 return bad;
}
static int orphan(const char *tag){
 if(prctl(PR_SET_CHILD_SUBREAPER,1))return 31;
 int set=0;if(prctl(PR_GET_CHILD_SUBREAPER,&set)||set!=1)return 32;
 int ids[2],ready[2];if(pipe(ids)||pipe(ready))return 33;
 pid_t mid=fork();if(mid<0)return 34;
 if(!mid){
  close(ids[0]);close(ready[1]);pid_t gc=fork();if(gc<0)_exit(35);
  if(!gc){close(ids[1]);printf("%s-grandchild PID=%ld original_PPId=%ld\n",tag,(long)getpid(),(long)getppid());
   char x;ssize_t n=read(ready[0],&x,1);
   printf("%s-grandchild after_parent_exit_PPId=%ld read=%ld\n",tag,(long)getppid(),(long)n);
   _exit(n==1&&x=='x'?19:36);
  }
  (void)write(ids[1],&gc,sizeof(gc));close(ids[1]);close(ready[0]);
  printf("%s-intermediate PID=%ld grandchild=%ld\n",tag,(long)getpid(),(long)gc);_exit(17);
 }
 close(ids[1]);close(ready[0]);pid_t gc=-1;
 ssize_t n=read(ids[0],&gc,sizeof(gc));close(ids[0]);
 if(n!=(ssize_t)sizeof(gc)){kill(mid,SIGKILL);waitpid(mid,NULL,0);close(ready[1]);return 37;}
 int bad=collect("reap-intermediate",mid,17);
 char s[100]={0};int observed=state(gc,s,sizeof(s));long newparent=parent(gc);
 printf("%s-orphan observed_PID=%ld adopted_PPId=%ld subreaper_PID=%ld State=%s",tag,(long)gc,newparent,(long)getpid(),observed==0?s:"unavailable\n");
 if(write(ready[1],"x",1)!=1)bad=1;
 close(ready[1]);
 bad|=collect("reap-adopted",gc,19);
 return bad||observed<0||newparent!=getpid()?38:0;
}
static int multiple(void){
 notifications=0;struct sigaction sa={0};sa.sa_handler=notice;sigemptyset(&sa.sa_mask);
 if(sigaction(SIGCHLD,&sa,NULL))return 41;
 int gate[2];if(pipe(gate))return 42;pid_t c[3];
 for(int i=0;i<3;i++){c[i]=fork();if(c[i]<0)return 43;
  if(!c[i]){close(gate[1]);char b;ssize_t n=read(gate[0],&b,1);_exit(n==0?40+i:44);}
 }
 close(gate[0]);close(gate[1]);
 int total=0,observed[3]={0};
 for(int attempts=0;attempts<220&&total<3;attempts++){
  int st;pid_t id=waitpid(-1,&st,WNOHANG);
  if(id>0){total++;for(int i=0;i<3;i++)if(c[i]==id&&WIFEXITED(st)&&WEXITSTATUS(st)==40+i)observed[i]=1;}
  else if(id==0||errno==EINTR)nap(10);
  else if(errno==ECHILD)break;
  else return 45;
 }
 int st;errno=0;pid_t after=waitpid(-1,&st,WNOHANG);int err=errno;
 printf("E-SIGCHLD delivered_notifications=%d child_exits=3 reaped=%d verified_codes=%d%d%d final_wait=%ld errno=%d\n",
  (int)notifications,total,observed[0],observed[1],observed[2],(long)after,err);
 return total==3&&observed[0]&&observed[1]&&observed[2]&&after==-1&&err==ECHILD?0:46;
}
static int peek(void){
 pid_t c=fork();if(c<0)return 51;if(!c)_exit(33);
 siginfo_t info={0};if(waitid(P_PID,(id_t)c,&info,WEXITED|WNOWAIT))return 52;
 char s[100]={0};int ok=state(c,s,sizeof(s));
 printf("F-WNOWAIT child=%ld si_pid=%ld si_status=%d observed_state=%s",(long)c,(long)info.si_pid,info.si_status,ok==0?s:"unavailable\n");
 int bad=collect("F-reap",c,33);int st;errno=0;pid_t again=waitpid(c,&st,WNOHANG);
 printf("F-second-wait=%ld errno=%d\n",(long)again,errno);
 return bad||ok||!strchr(s,'Z')||again!=-1||errno!=ECHILD?53:0;
}
static void *threadwait(void *argument){char b;int fd=*(int*)argument;(void)read(fd,&b,1);return NULL;}
static int tasks(void){
 DIR *d=opendir("/proc/self/task");if(!d)return -1;int n=0;struct dirent *e;
 while((e=readdir(d)))if(e->d_name[0]!='.')n++;
 closedir(d);return n;
}
static int compare(void){
 pid_t p[3];for(int i=0;i<3;i++){p[i]=fork();if(p[i]<0)return 61;if(!p[i])_exit(50+i);}
 int allz=1;for(int i=0;i<3;i++)if(zombie(p[i]))allz=0;
 int gate[2];if(pipe(gate))return 62;pthread_t th[3];
 for(int i=0;i<3;i++)if(pthread_create(&th[i],NULL,threadwait,&gate[0]))return 63;
 nap(30);int t=tasks();
 printf("H-parent=%ld unreaped_children=3 all_Z=%d parent_native_threads=%d\n",(long)getpid(),allz,t);
 for(int i=0;i<3;i++){char s[80]={0};state(p[i],s,sizeof(s));printf("H-child PID=%ld PPID=%ld State=%s",(long)p[i],parent(p[i]),s);}
 close(gate[1]);for(int i=0;i<3;i++)pthread_join(th[i],NULL);close(gate[0]);
 int bad=0;for(int i=0;i<3;i++)bad|=collect("H-reap",p[i],50+i);
 printf("H-postcleanup parent_native_threads=%d\n",tasks());
 return bad||!allz||t<4?64:0;
}
int main(int argc,char **argv){
 setbuf(stdout,NULL);if(argc!=2)return 64;
 if(!strcmp(argv[1],"A"))return basic();
 if(!strcmp(argv[1],"B"))return held();
 if(!strcmp(argv[1],"C"))return orphan("C");
 if(!strcmp(argv[1],"D"))return orphan("D-subreaper");
 if(!strcmp(argv[1],"E"))return multiple();
 if(!strcmp(argv[1],"F"))return peek();
 if(!strcmp(argv[1],"H"))return compare();
 return 64;
}
