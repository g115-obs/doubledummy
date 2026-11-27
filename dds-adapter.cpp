#include <cstring>
#include "dll.h"

extern "C" int evaluate(const char* pbn,int trump,int first,int s0,int r0,int s1,int r1,int s2,int r2,int* out) {
    static bool initialized = false;
    if (!initialized) { SetResources(32, 1); initialized = true; }
    dealPBN deal{};
    if (std::strlen(pbn) >= sizeof(deal.remainCards)) return -1;
    std::strcpy(deal.remainCards,pbn);
    deal.trump=trump; deal.first=first;
    deal.currentTrickSuit[0]=s0; deal.currentTrickRank[0]=r0;
    deal.currentTrickSuit[1]=s1; deal.currentTrickRank[1]=r1;
    deal.currentTrickSuit[2]=s2; deal.currentTrickRank[2]=r2;
    futureTricks f{};
    int result=SolveBoardPBN(deal,-1,3,1,&f,0);
    if(result!=RETURN_NO_FAULT) return result;
    for(int i=0;i<f.cards;i++) {
        for(int rank=2;rank<=14;rank++) {
            if(rank==f.rank[i] || (f.equals[i] & (1<<rank)))
                out[f.suit[i]*13+rank-2]=f.score[i];
        }
    }
    return result;
}
