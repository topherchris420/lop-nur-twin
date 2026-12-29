"""Independent explicit BFS of the *abstract* eight-gate workflow; not production code."""
from collections import deque
import json

def explore(mutant=False, max_states=None):
    req=0xbf if mutant else 0xff
    initial=(0,False); q=deque([initial]); prev={initial:None}; edges=0
    while q:
        bits,ready=s=q.popleft()
        if ready and bits!=0xff:
            trace=[]
            while prev[s] is not None:
                s,action=prev[s]; trace.append(action)
            return {'verdict':'violated','witness':trace[::-1],'missing_bit':6,'ready_bits':bits}
        nxt=[((bits^(1<<i),False),f'edit {i}') for i in range(8)]
        if not ready:nxt.append(((bits,(bits&req)==req),'assess'))
        for t,a in nxt:
            edges+=1
            if t not in prev:
                if max_states is not None and len(prev)>=max_states:
                    return {'verdict':'bounded','cap':max_states}
                prev[t]=(s,a);q.append(t)
    return {'verdict':'proved-model-only','states':len(prev),'edges':edges}

def main():
    out={'fixed':explore(),'mutant':explore(True),'bounded':explore(max_states=10)}
    assert out['fixed']['states']==257
    assert out['mutant']['ready_bits']==191 and len(out['mutant']['witness'])==8
    assert out['bounded']['verdict']=='bounded'
    print(json.dumps(out,indent=2))
if __name__=='__main__':main()
