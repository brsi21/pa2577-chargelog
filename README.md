# ChargeLog · EV charging costs

A driver enters the energy delivered and a flat electricity price. ChargeLog calculates the energy cost in Swedish kronor and lists the 20 most recent entries. For example, 40 kWh at 2.50 SEK/kWh costs **100.00 SEK**. Parking, time charges and other fees are excluded.

## How a session is saved

1. The browser sends the energy and price to `POST /api/sessions` on the [session service](log/server.js).
2. The session service calls `GET http://price:3001/api/price?kWh=40&rate=2.5`. The [price service](price/server.js) checks the range and calculates the amount.
3. The session service stores the result and timestamp in MongoDB. The [browser](log/index.html) loads the history with `GET /api/sessions`.

Only the session service accesses MongoDB. Both application services can run multiple copies because neither keeps session history in local memory.

## Run on Docker Desktop with Kubernetes

Start Kubernetes and check that the docker-desktop node is Ready. Run these commands from the repository root in PowerShell.

```powershell
kubectl --context docker-desktop get nodes
kubectl --context docker-desktop apply -f deploy.yaml
kubectl --context docker-desktop -n chargelog get pods,pvc
```

Once all three pods are Ready and the history claim is Bound, start the local connection.

```powershell
kubectl --context docker-desktop -n chargelog port-forward service/log 8081:3000
```

Keep the terminal open and visit [ChargeLog](http://127.0.0.1:8081). Use fictional data only. The [deployment](deploy.yaml) uses [chargelog-log](https://hub.docker.com/r/brajesh312/chargelog-log) and [chargelog-price](https://hub.docker.com/r/brajesh312/chargelog-price), both tagged `demo-18550-4283`, plus `mongo:7.0`.

## Check scaling and storage

In a second terminal, check the replica counts after each change.

```powershell
kubectl --context docker-desktop -n chargelog scale deployment/price --replicas=3
kubectl --context docker-desktop -n chargelog rollout status deployment/price
kubectl --context docker-desktop -n chargelog get deploy
kubectl --context docker-desktop -n chargelog scale deployment/log --replicas=2
kubectl --context docker-desktop -n chargelog rollout status deployment/log
kubectl --context docker-desktop -n chargelog get deploy
```

The demonstration ran with three price pods, two session pods and one MongoDB pod. The 100 SEK record retained its database ID after the MongoDB pod was replaced. MongoDB mounts a 1 GiB volume at `/data/db`. A full cluster restart remains untested.

## Trade-offs

For a single driver, a separate price service adds an HTTP request and operating cost. For a fleet, history queries can increase without adding price replicas. More pods on one computer still share the same CPU and memory. The replica check does not measure throughput.

If pricing is unavailable, the application can still display history. The single database is a point of failure. Persistent storage cannot replace a backup.

## Local testing and limits

Run `docker compose up --build` for local development on port 8080 with a separate volume. With Node.js 24, `node --test test.js` checks both HTTP services using an in-memory stand-in for MongoDB.

The application containers run as an unprivileged user. The browser connects over a local tunnel. The demo has no login or database authentication. A real fleet application would need authenticated users, restricted database access, encrypted connections and billing-grade decimal arithmetic.

PA2577 coursework example. The example code and deployment were prepared with AI assistance.
