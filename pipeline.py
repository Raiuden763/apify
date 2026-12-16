"""Prepare Apify results for review, then publish approved CSV batches."""
import base64, hashlib, hmac, secrets, time
import argparse, csv, json, os, re
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from datetime import datetime,timezone
from urllib.parse import urlsplit

STORE='key-value-stores/IuohFO1Pvtb1Uy6hR'
HEADER='koc账号名(唯一ID） koc名称 主页链接 WhatsApp WhatsApp链接 邮件 DM 垂类 平台 地区 粉丝数 备注'.split()
def api(path, data=None, method=None):
    req=Request('https://api.apify.com/v2/'+path,method=method,
        data=None if data is None else json.dumps(data).encode(),
        headers={'Authorization':'Bearer '+os.environ['APIFY'].strip(),'Content-Type':'application/json'})
    with urlopen(req,timeout=240) as r:
        raw=r.read()
        return json.loads(raw) if raw else None

def actor(name, data):
    return api('acts/apify~'+name+'/run-sync-get-dataset-items?maxTotalChargeUsd=0.50',data)

def collect(handles):
    if not handles:
        posts=actor('instagram-hashtag-scraper',dict(hashtags=['carbuyinguae','carconsultantdubai','автоподбордубай','استشارات_سيارات'],resultsLimit=15,resultsType='posts'))
        handles=sorted({p['ownerUsername'] for p in posts if p.get('ownerUsername')})
    if not handles: raise ValueError('No handles')
    return actor('instagram-profile-scraper',dict(usernames=handles))

def shortlist(profiles):
    for x in profiles:
        count=x.get('followersCount') or 0
        if x.get('private') or not 1000<=count<=30000: continue
        bio=x.get('biography') or ''
        posts=[(i.get('url'),i.get('caption') or '') for i in x.get('latestPosts',[])]
        t=bio+' '+' '.join(i[1] for i in posts)
        if not re.search('consult|concierge|buying advice|car sourcing|подбор|استشار|help you (buy|find|choose)',t,re.I):continue
        wa=urlsplit(x.get('externalUrl') or '')
        yield dict(id=x['username'],name=x.get('fullName'),followers=count,bio=bio,
                   whatsapp=wa.path.strip('/+').split('/')[0] if wa.hostname=='wa.me' else '',
                   emails=sorted(set(re.findall(r'[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}',bio))),posts=posts)
def publish(path):
    with open(path,encoding='utf-8-sig') as f:
        reader=csv.reader(f)
        if next(reader)!=HEADER:raise ValueError('Unexpected columns')
        rows=list(reader)
    if not rows or len(rows)>100:raise ValueError('Expected 1–100 reviewed profiles')
    for row in rows:
        if len(row)!=12 or not re.fullmatch('[a-zA-Z0-9_.]{1,30}',row[0]) or not 1000<=int(row[10])<=30000 or row[8]!='Instagram':raise ValueError('Invalid row')
    if api(STORE)['data']['generalAccess']!='RESTRICTED':raise ValueError('Storage must be private')
    path=STORE+'/records/QUEUE'
    try: batches=api(path)
    except HTTPError as e:
        if e.code!=404:raise
        batches=[]
    known={r[0].lower() for batch in batches for r in batch['rows']}
    new=[]
    for row in rows:
        if row[0].lower() not in known:
            new.append(row)
            known.add(row[0].lower())
    if new:
        batches.append(dict(id=datetime.now(timezone.utc).isoformat(),rows=new))
        api(path,batches,'PUT')
    if api(path)!=batches:raise RuntimeError('Read-back mismatch')
    print('Queued:',len(new),'Total:',sum(len(b['rows']) for b in batches))
def notify_sheet():
    url=os.environ['SYLVIE_URL']
    key=os.environ['SYNC_SECRET']
    if not re.fullmatch(r'https://script[.]google[.]com/macros/s/[A-Za-z0-9_-]+/exec',url) or len(key)<32:
        raise ValueError('Check deployment URL and signing secret')
    now=int(time.time()*1000)
    nonce=secrets.token_hex(16)
    sig=hmac.new(key.encode(), f'sylvie:{now}:{nonce}'.encode(), hashlib.sha256).digest()
    data=json.dumps(dict(time=now,nonce=nonce,sig=base64.b64encode(sig).decode())).encode()
    with urlopen(Request(url,data=data,headers={'Content-Type':'application/json'}),timeout=120) as r:
        result=json.load(r)
    if result.get('ok') is not True:raise RuntimeError('Sheet sync not confirmed')
    print('Sheet added:', result['added'])

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--publish-reviewed')
    p.add_argument('handles',nargs='*')
    args=p.parse_args()
    if args.publish_reviewed:
        if not os.getenv('SYLVIE_URL') or not os.getenv('SYNC_SECRET'):
            p.error('Configure SYLVIE_URL and SYNC_SECRET before publishing')
        publish(args.publish_reviewed)
        notify_sheet()
    else:print(json.dumps(list(shortlist(collect(args.handles))),ensure_ascii=False))
