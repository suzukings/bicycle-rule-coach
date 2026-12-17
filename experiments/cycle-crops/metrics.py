#!/usr/bin/env python3
"""Read reports from qa/training-detection.cjs & qa/ride-browser.cjs."""
from pathlib import Path
from statistics import median
from math import ceil
import json
def latency(frames,key):
 times=sorted(f[key] for f in frames)
 return {'n':len(times),'medianMs':round(median(times),1),'p95Ms':round(times[ceil(len(times)*.95)-1],1),'maxMs':round(max(times),1),'under1s':sum(t<=1000 for t in times)}
def candidates(f):
 return [(idx,d) for idx,d in enumerate(f['detections']) if d['kind']=='bicycle']
def film(r):
 frames=[f for f in r['frames'] if f['scene']!='credits']
 # No oncoming bicycle appears in these chapters. Ignore unlabelled
 # distant or clipped cycles in the two cycle chapters as negatives.
 negative=[f for f in frames if f['scene'] in ('junction','station','avenue','alley')]
 positives=[f for f in frames if any(ref['label']=='bike' for ref in f['reference'])]
 matches=[f['seconds'] for f in positives if any(ref['label']=='bike' and ref['matchedIndex'] is not None for ref in f['reference'])]
 return {
  'sha256':r['videoSha256'],'codeSha256':r['codeSha256']['src/vision.mjs'],
  'referenceBoxes':len(positives),'matchedTimes':matches,'matchedCount':len(matches),
  'negativeFrames':len(negative),'falseAlarmTimes':[f['seconds'] for f in negative if candidates(f)],
  'negativeCredits':sum(bool(candidates(f)) for f in r['frames'] if f['scene']=='credits'),
  'allBicycleCandidates':[(f['seconds'],d['bbox'],d['score'],i not in f['unmatchedIndices']) for f in frames for i,d in candidates(f)],
  'timing':latency(frames,'elapsedMs'),'riderFramesTiming':latency(positives,'elapsedMs'),
  'referenceSummary':r['summary']['overall']}
def street(r):
 frames=[f for f in r['frames'] if f['label'] in ('path','street')]
 # score only the hand-labelled path rider and the walking segment
 positives=[f for f in frames if 'bicycleMatch' in f]
 negative=[f for f in frames if f['label']=='path' and 'bicycleMatch' not in f]
 matches=[f['seconds'] for f in positives if f['bicycleMatch']]
 return {
  'referenceBoxes':len(positives),'matchedTimes':matches,'matchedCount':len(matches),
  'walkFrames':len(negative),'bicycleDuringWalkTimes':[f['seconds'] for f in negative if candidates(f)],
  'allBicycleCandidates':[(f['label'],f['seconds'],d['bbox'],round(d['score'],4),f.get('bicycleMatch')) for f in frames for i,d in candidates(f)],
  'timing':latency(frames,'totalMs'),'riderFramesTiming':latency(positives,'totalMs'),
  'otherDetections':{k:v for k,v in r['stats'].items() if k!='timingMs'}}
if __name__=='__main__':
 metrics={}
 for variant in ['base','shoulder','torso']:
  data=metrics[variant]={}
  for key,parse in [('film',film),('real',street),('extra',street),('repeat',street)]:
   p=Path('runs')/(variant+'-'+key+'.json')
   if not p.exists() or not p.stat().st_size:continue
   r=json.loads(p.read_text())
   s=data[key]=parse(r)
   print(variant,key,s['matchedCount'],s['timing'],s['allBicycleCandidates'])
 Path('metrics.json').write_text(json.dumps(metrics,indent=2)+'\n')
