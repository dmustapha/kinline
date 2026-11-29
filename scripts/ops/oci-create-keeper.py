#!/usr/bin/env python3
"""Create the Kinline keeper host on Oracle Cloud (Always-Free A1.Flex), isolated in its own subnet.
Approved by Dami in chat on 2026-11-29 ("create the vm for the keeper").
Creates ONLY new resources: a security list, a subnet, one instance. Never modifies or deletes existing resources.
No secrets are printed. Resource IDs go to a local file outside the repo (argv[1])."""
import json, subprocess, sys, time

OUT = sys.argv[1]
DEV_IP = sys.argv[2]            # Dami's current public IP, SSH allowed from this /32 only
PUBKEY = sys.argv[3]            # path to the NEW public key
AD = "ABHv:CA-TORONTO-1-AD-1"

def oci(*a, ok_fail=False):
    p = subprocess.run(["oci", *a, "--output", "json"], capture_output=True, text=True)
    if p.returncode != 0:
        if ok_fail:
            return None, p.stderr
        print("OCI ERROR:", p.stderr[-600:]); sys.exit(1)
    return (json.loads(p.stdout)["data"] if p.stdout.strip() else None), ""

tenancy = [l.split("=", 1)[1].strip() for l in open(__import__("os").path.expanduser("~/.oci/config")) if l.startswith("tenancy")][0]
vcn = oci("network", "vcn", "list", "--compartment-id", tenancy)[0][0]
subs, _ = oci("network", "subnet", "list", "--compartment-id", tenancy, "--vcn-id", vcn["id"])
pub = [s for s in subs if s["cidr-block"] == "10.0.0.0/24"][0]

state = {}
try:
    state = json.load(open(OUT))
except Exception:
    pass

# 1. dedicated security list: SSH from the developer IP only, all egress
if "seclist" not in state:
    ingress = [{"source": DEV_IP + "/32", "protocol": "6", "isStateless": False,
                "tcpOptions": {"destinationPortRange": {"min": 22, "max": 22}}, "description": "SSH from Dami only"}]
    egress = [{"destination": "0.0.0.0/0", "protocol": "all", "isStateless": False}]
    sl, _ = oci("network", "security-list", "create", "--compartment-id", tenancy, "--vcn-id", vcn["id"],
                "--display-name", "kinline-keeper-seclist", "--ingress-security-rules", json.dumps(ingress),
                "--egress-security-rules", json.dumps(egress), "--wait-for-state", "AVAILABLE")
    state["seclist"] = sl["id"]; json.dump(state, open(OUT, "w"))
print("security list:", state["seclist"][:40] + "...")

# 2. dedicated public subnet 10.0.2.0/24, reuses the existing route table (default route to the internet gateway)
if "subnet" not in state:
    sn, _ = oci("network", "subnet", "create", "--compartment-id", tenancy, "--vcn-id", vcn["id"],
                "--cidr-block", "10.0.2.0/24", "--display-name", "kinline-keeper-subnet",
                "--route-table-id", pub["route-table-id"], "--security-list-ids", json.dumps([state["seclist"]]),
                "--dhcp-options-id", pub["dhcp-options-id"], "--wait-for-state", "AVAILABLE")
    state["subnet"] = sn["id"]; json.dump(state, open(OUT, "w"))
print("subnet:", state["subnet"][:40] + "...")

# 3. image: latest Canonical Ubuntu 24.04 aarch64 for A1.Flex
imgs, _ = oci("compute", "image", "list", "--compartment-id", tenancy, "--shape", "VM.Standard.A1.Flex",
              "--operating-system", "Canonical Ubuntu", "--operating-system-version", "24.04",
              "--sort-by", "TIMECREATED", "--sort-order", "DESC", "--limit", "1")
image = imgs[0]["id"]; print("image:", imgs[0]["display-name"])

# 4. launch (retry on 'Out of host capacity')
if "instance" not in state:
    for attempt in range(1, 46):
        inst, err = oci("compute", "instance", "launch", "--availability-domain", AD, "--compartment-id", tenancy,
                        "--shape", "VM.Standard.A1.Flex", "--shape-config", '{"ocpus":1,"memoryInGBs":6}',
                        "--image-id", image, "--subnet-id", state["subnet"], "--assign-public-ip", "true",
                        "--boot-volume-size-in-gbs", "50", "--display-name", "kinline-keeper",
                        "--ssh-authorized-keys-file", PUBKEY, "--wait-for-state", "RUNNING", ok_fail=True)
        if inst:
            state["instance"] = inst["id"]; json.dump(state, open(OUT, "w")); break
        low = err.lower()
        print(time.strftime("%H:%M:%S"), "launch attempt", attempt, "failed:", "OUT OF HOST CAPACITY" if "out of host capacity" in low else err.strip()[-300:].replace("\n", " "), flush=True)
        if "out of host capacity" not in low and "toomanyrequests" not in low and "too many requests" not in low:
            print("NOT a capacity or rate-limit error; stopping."); sys.exit(2)
        time.sleep(420 if "too many" in low else 240)
    else:
        print("OUT-OF-CAPACITY after 45 attempts; subnet and security list exist, retry later or use the scheduled job."); sys.exit(3)
print("instance:", state["instance"][:40] + "...")

va, _ = oci("compute", "instance", "list-vnics", "--instance-id", state["instance"])
print("public ip:", va[0]["public-ip"])
state["publicIp"] = va[0]["public-ip"]; json.dump(state, open(OUT, "w"))
