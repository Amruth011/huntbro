import requests, time, json, uuid
U="https://dsitjhlqlvkrpbhdqlhk.supabase.co"
K="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRzaXRqaGxxbHZrcnBiaGRxbGhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5MTI1NTUsImV4cCI6MjEwODQ4ODU1NX0.KOgAgyd8duemaE7Q3GbwZLkD1c3-DOVJGN4dT1AqG8I"
R=[]
def ok(n,c): R.append((n,c)); print(("PASS " if c else "FAIL ")+n)
def signup(tag):
    e=f"e2e.{tag}.{int(time.time())}@huntbro-test.dev"; p="Test!"+uuid.uuid4().hex[:12]
    r=requests.post(U+"/auth/v1/signup",headers={"apikey":K},json={"email":e,"password":p}).json()
    return r["access_token"], r["user"]["id"], e
def H(t): return {"apikey":K,"Authorization":"Bearer "+t,"Content-Type":"application/json","Prefer":"return=representation"}
ta,ua,ea=signup("a"); tb,ub,eb=signup("b"); print("users ok")
# A posts
posts=[]
for c in ["interview","vent","win","referral"]:
    r=requests.post(U+"/rest/v1/community_posts",headers=H(ta),json={"user_id":ua,"category":c,"title":f"E2E {c}","content":"test [Redacted]","is_anonymous":True,"author_alias":"Anonymous Hunter"})
    ok(f"A posts {c}",r.status_code==201); posts.append(r.json()[0]["id"] if r.ok else None)
p=posts[0]
r=requests.post(U+"/rest/v1/community_posts",headers=H(tb),json={"user_id":ua,"category":"vent","title":"spoof","content":"x","is_anonymous":True,"author_alias":"x"})
ok("B cannot post as A",r.status_code in(401,403))
r=requests.get(U+f"/rest/v1/community_posts?id=eq.{p}",headers=H(tb)).json()
ok("B sees A post",len(r)==1); ok("No email in post row",ea not in json.dumps(r))
r=requests.post(U+"/rest/v1/community_reactions",headers=H(tb),json={"post_id":p,"user_id":ub,"reaction_type":"relatable"}); ok("B upvotes",r.status_code==201)
r=requests.post(U+"/rest/v1/community_reactions",headers=H(tb),json={"post_id":p,"user_id":ub,"reaction_type":"relatable"}); ok("Duplicate upvote rejected",r.status_code==409)
n=requests.get(U+f"/rest/v1/community_reactions?post_id=eq.{p}",headers=H(ta)).json(); ok("A sees 1 upvote",len(n)==1)
r=requests.post(U+"/rest/v1/community_comments",headers=H(tb),json={"post_id":p,"user_id":ub,"author_alias":"Hunter","content":"great"}); ok("B comments",r.status_code==201); cid=r.json()[0]["id"] if r.ok else ""
c=requests.get(U+f"/rest/v1/community_comments?post_id=eq.{p}",headers=H(ta)).json(); ok("A sees B comment",len(c)==1)
r=requests.put(U+"/auth/v1/user",headers=H(tb),json={"data":{"saved_feed_posts":[p]}}); ok("B bookmark saved",r.ok and p in r.json()["user_metadata"]["saved_feed_posts"])
ma=requests.get(U+"/auth/v1/user",headers=H(ta)).json()["user_metadata"]; ok("A bookmarks unaffected","saved_feed_posts" not in ma)
requests.delete(U+f"/rest/v1/community_posts?id=eq.{p}",headers=H(tb))
ok("B cannot delete A post",len(requests.get(U+f"/rest/v1/community_posts?id=eq.{p}",headers=H(ta)).json())==1)
requests.patch(U+f"/rest/v1/community_posts?id=eq.{p}",headers=H(tb),json={"title":"hacked"})
ok("B cannot edit A post",requests.get(U+f"/rest/v1/community_posts?id=eq.{p}",headers=H(ta)).json()[0]["title"]=="E2E interview")
requests.delete(U+f"/rest/v1/community_comments?id=eq.{cid}",headers=H(ta))
ok("A cannot delete B comment",len(requests.get(U+f"/rest/v1/community_comments?id=eq.{cid}",headers=H(tb)).json())==1)
# private tables
j=requests.post(U+"/rest/v1/jobs",headers=H(ta),json={"user_id":ua,"company":"SecretCo","role":"Eng"}); ok("A creates private job",j.status_code==201)
for t in ["jobs","resumes","outreach_targets","saved_jobs","wins_vents","message_templates"]:
    r=requests.get(U+f"/rest/v1/{t}?user_id=eq.{ua}",headers=H(tb)); ok(f"B cannot read A {t}",r.ok and r.json()==[])
ok("Signed-out cannot read jobs",requests.get(U+"/rest/v1/jobs",headers={"apikey":K}).json()==[])
# cleanup
requests.delete(U+f"/rest/v1/community_comments?id=eq.{cid}",headers=H(tb))
requests.delete(U+f"/rest/v1/community_reactions?user_id=eq.{ub}",headers=H(tb))
for x in posts: requests.delete(U+f"/rest/v1/community_posts?id=eq.{x}",headers=H(ta))
requests.delete(U+f"/rest/v1/jobs?user_id=eq.{ua}",headers=H(ta))
ok("Cleanup: A posts gone",requests.get(U+f"/rest/v1/community_posts?user_id=eq.{ua}",headers=H(ta)).json()==[])
print(sum(c for _,c in R),"/",len(R))
