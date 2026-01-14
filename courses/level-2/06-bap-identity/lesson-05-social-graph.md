# Lesson 6.5: Social Graph on Bitcoin

## Learning Objectives

- Building social connections with BAP
- Follow/unfollow patterns and transaction types
- Querying and traversing the social graph
- Finding mutual connections and friend networks
- Privacy considerations for on-chain social data
- Building real-world BSocial-style applications

## Introduction

BAP enables a revolutionary concept: a decentralized social graph on Bitcoin. Unlike traditional social networks where your connections live in company databases (Facebook, Twitter, LinkedIn), BAP attestations create a permanent, portable, censorship-resistant social network that you truly own.

Your social graph includes:
- **Following**: Identities you follow
- **Followers**: Identities following you
- **Mutual connections**: Bidirectional relationships
- **Trust network**: Web of verified identities
- **Reputation**: Aggregated attestations

This lesson explores building social features using BAP attestations.

## Social Graph Fundamentals

### Graph Theory Basics

A social graph is a directed graph where:
- **Nodes**: BAP identities
- **Edges**: Attestations between identities
- **Direction**: From attester to attestee

```
Alice --[follows]--> Bob
Bob --[follows]--> Charlie
Alice --[follows]--> Charlie

Mutual connection: Alice <--[follows]--> Bob
```

### Social Attestation Types

```typescript
// Follow (directional)
const FOLLOW_URN = 'urn:bap:social:follow'

// Unfollow (revokes follow)
const UNFOLLOW_URN = 'urn:bap:social:unfollow'

// Block (prevents following)
const BLOCK_URN = 'urn:bap:social:block'

// Friend request (pending mutual)
const FRIEND_REQUEST_URN = 'urn:bap:social:friend:request'
const FRIEND_ACCEPT_URN = 'urn:bap:social:friend:accept'
```

## Implementing Follow/Unfollow

### Follow an Identity

```typescript
import { PrivateKey } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

async function followIdentity(
  myIdentity: BAPIdentity,
  theirIdentityKey: string,
  paymentKey: PrivateKey,
  sequenceNumber: number = 1
) {
  console.log('Following:', theirIdentityKey)

  const paymentUtxos = await fetchPayUtxos(
    paymentKey.toPublicKey().toAddress()
  )

  const tx = createAttestationTransaction(
    myIdentity,
    theirIdentityKey,
    'urn:bap:social:follow',
    sequenceNumber,
    paymentUtxos[0],
    paymentKey
  )

  await tx.sign()
  await tx.fee()
  const result = await tx.broadcast()

  console.log('✅ Follow transaction:', result.txid)
  return result.txid
}
```

### Unfollow an Identity

```typescript
async function unfollowIdentity(
  myIdentity: BAPIdentity,
  theirIdentityKey: string,
  paymentKey: PrivateKey,
  previousSequence: number
) {
  console.log('Unfollowing:', theirIdentityKey)

  const paymentUtxos = await fetchPayUtxos(
    paymentKey.toPublicKey().toAddress()
  )

  // Increment sequence to supersede follow
  const newSequence = previousSequence + 1

  const tx = createAttestationTransaction(
    myIdentity,
    theirIdentityKey,
    'urn:bap:social:unfollow',
    newSequence,
    paymentUtxos[0],
    paymentKey
  )

  await tx.sign()
  await tx.fee()
  const result = await tx.broadcast()

  console.log('✅ Unfollow transaction:', result.txid)
  return result.txid
}
```

### Check Follow Status

```typescript
async function getFollowStatus(
  followerAddress: string,
  followeeIdentityKey: string
): Promise<'following' | 'not-following' | 'blocked'> {
  const attestations = await getAttestations(followerAddress)

  // Filter attestations for this specific identity
  const relevantAttestations = attestations
    .filter(att => att.attesteeIdentityKey === followeeIdentityKey)
    .filter(att => att.urn.startsWith('urn:bap:social:'))
    .sort((a, b) => b.sequence - a.sequence) // Latest first

  if (relevantAttestations.length === 0) {
    return 'not-following'
  }

  // Check latest attestation
  const latest = relevantAttestations[0]

  if (latest.urn === 'urn:bap:social:follow') {
    return 'following'
  } else if (latest.urn === 'urn:bap:social:block') {
    return 'blocked'
  } else {
    return 'not-following'
  }
}

// Usage
const status = await getFollowStatus(
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  'AJz8x2BXf3e4K...'
)
console.log('Follow status:', status)
```

## Querying the Social Graph

### Get Following List

```typescript
async function getFollowing(identityAddress: string): Promise<string[]> {
  const attestations = await getAttestations(identityAddress)

  // Group by attestee
  const followMap = new Map<string, any>()

  for (const att of attestations) {
    if (!att.urn.startsWith('urn:bap:social:')) continue

    const existing = followMap.get(att.attesteeIdentityKey)

    if (!existing || att.sequence > existing.sequence) {
      followMap.set(att.attesteeIdentityKey, att)
    }
  }

  // Filter to only active follows
  const following: string[] = []

  for (const [identityKey, attestation] of followMap) {
    if (attestation.urn === 'urn:bap:social:follow') {
      following.push(identityKey)
    }
  }

  return following
}

// Usage
const following = await getFollowing('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')
console.log('Following count:', following.length)
console.log('Following:', following)
```

### Get Followers List

```typescript
async function getFollowers(identityKey: string): Promise<string[]> {
  // Query Sigma Identity API for attestations TO this identity
  const response = await fetch(
    `https://api.sigmaidentity.com/api/v1/attestations/to/${identityKey}?urn=urn:bap:social:follow`
  )

  const data = await response.json()

  if (data.status !== 'OK') {
    return []
  }

  // Group by attester and get latest
  const followerMap = new Map<string, any>()

  for (const att of data.result) {
    const existing = followerMap.get(att.attesterAddress)

    if (!existing || att.sequence > existing.sequence) {
      followerMap.set(att.attesterAddress, att)
    }
  }

  // Filter active follows
  const followers: string[] = []

  for (const [address, attestation] of followerMap) {
    if (attestation.urn === 'urn:bap:social:follow') {
      followers.push(address)
    }
  }

  return followers
}

// Usage
const followers = await getFollowers('AJz8x2BXf3e4K...')
console.log('Follower count:', followers.length)
```

### Find Mutual Connections

```typescript
async function getMutualConnections(
  identity1: string,
  identity2: string
): Promise<string[]> {
  const [following1, following2] = await Promise.all([
    getFollowing(identity1),
    getFollowing(identity2)
  ])

  const set1 = new Set(following1)
  const set2 = new Set(following2)

  const mutual = [...set1].filter(id => set2.has(id))

  return mutual
}

// Usage
const mutual = await getMutualConnections(
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
)

console.log('Mutual connections:', mutual.length)
console.log('You both follow:', mutual)
```

### Check if Following Each Other

```typescript
async function areMutualFollows(
  address1: string,
  address2: string
): Promise<boolean> {
  const [following1, following2] = await Promise.all([
    getFollowing(address1),
    getFollowing(address2)
  ])

  const identityKey1 = deriveIdentityKey(address1)
  const identityKey2 = deriveIdentityKey(address2)

  const address1FollowsAddress2 = following1.includes(identityKey2)
  const address2FollowsAddress1 = following2.includes(identityKey1)

  return address1FollowsAddress2 && address2FollowsAddress1
}

// Usage
const areMutual = await areMutualFollows(
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
)

console.log('Mutual follows:', areMutual ? '✅' : '❌')
```

## 🌐 Advanced Social Graph Queries

### Build Complete Social Graph

```typescript
interface SocialNode {
  address: string
  identityKey: string
  name?: string
  following: string[]
  followers: string[]
  mutualConnections: string[]
}

async function buildSocialGraph(
  startAddress: string,
  depth: number = 2
): Promise<Map<string, SocialNode>> {
  const graph = new Map<string, SocialNode>()
  const queue: Array<{ address: string; currentDepth: number }> = [
    { address: startAddress, currentDepth: 0 }
  ]
  const visited = new Set<string>()

  while (queue.length > 0) {
    const { address, currentDepth } = queue.shift()!

    if (visited.has(address) || currentDepth > depth) {
      continue
    }

    visited.add(address)

    // Get profile
    const profile = await getProfile(address)
    const identityKey = deriveIdentityKey(address)

    // Get following and followers
    const [following, followers] = await Promise.all([
      getFollowing(address),
      getFollowers(identityKey)
    ])

    // Calculate mutual connections
    const followingSet = new Set(following)
    const mutual = followers.filter(f => {
      const followerKey = deriveIdentityKey(f)
      return followingSet.has(followerKey)
    })

    // Add to graph
    graph.set(address, {
      address,
      identityKey,
      name: profile.name,
      following,
      followers,
      mutualConnections: mutual
    })

    // Queue connections for traversal
    if (currentDepth < depth) {
      for (const followingKey of following) {
        // Convert identity key to address (would need API lookup)
        // queue.push({ address: followingAddress, currentDepth: currentDepth + 1 })
      }
    }
  }

  return graph
}

// Usage
const graph = await buildSocialGraph('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', 2)

console.log('Social graph size:', graph.size, 'nodes')

for (const [address, node] of graph) {
  console.log(`\n${node.name || address}:`)
  console.log('  Following:', node.following.length)
  console.log('  Followers:', node.followers.length)
  console.log('  Mutual:', node.mutualConnections.length)
}
```

### Suggest Connections

```typescript
async function suggestConnections(
  myAddress: string,
  limit: number = 10
): Promise<Array<{ address: string; score: number; reason: string }>> {
  const myFollowing = await getFollowing(myAddress)
  const suggestions = new Map<string, { score: number; reasons: string[] }>()

  // Get following of people I follow
  for (const followingKey of myFollowing) {
    // Would need to resolve identity key to address
    const theirFollowing = await getFollowing(/* address */)

    for (const suggestedKey of theirFollowing) {
      if (myFollowing.includes(suggestedKey)) {
        continue // Already following
      }

      if (!suggestions.has(suggestedKey)) {
        suggestions.set(suggestedKey, { score: 0, reasons: [] })
      }

      const entry = suggestions.get(suggestedKey)!
      entry.score += 1
      entry.reasons.push(`Followed by someone you follow`)
    }
  }

  // Convert to array and sort by score
  const sorted = Array.from(suggestions.entries())
    .map(([address, data]) => ({
      address,
      score: data.score,
      reason: data.reasons[0]
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  return sorted
}

// Usage
const suggestions = await suggestConnections(
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  10
)

console.log('Suggested connections:')
suggestions.forEach(s => {
  console.log(`  ${s.address} (score: ${s.score})`)
  console.log(`    ${s.reason}`)
})
```

### Calculate Network Influence

```typescript
interface InfluenceMetrics {
  followerCount: number
  followingCount: number
  mutualConnectionsCount: number
  attestationsReceived: number
  attestationsGiven: number
  influenceScore: number
}

async function calculateInfluence(
  address: string
): Promise<InfluenceMetrics> {
  const identityKey = deriveIdentityKey(address)

  const [following, followers, attestations] = await Promise.all([
    getFollowing(address),
    getFollowers(identityKey),
    getAttestations(address)
  ])

  // Calculate mutual connections
  const followingSet = new Set(following)
  const mutual = followers.filter(f =>
    followingSet.has(deriveIdentityKey(f))
  )

  // Get attestations received
  const receivedResponse = await fetch(
    `https://api.sigmaidentity.com/api/v1/attestations/to/${identityKey}`
  )
  const receivedData = await receivedResponse.json()
  const attestationsReceived = receivedData.result?.length || 0

  // Calculate influence score
  // Formula: (followers * 10) + (mutual * 20) + (attestations received * 5)
  const influenceScore =
    (followers.length * 10) +
    (mutual.length * 20) +
    (attestationsReceived * 5)

  return {
    followerCount: followers.length,
    followingCount: following.length,
    mutualConnectionsCount: mutual.length,
    attestationsReceived,
    attestationsGiven: attestations.length,
    influenceScore
  }
}

// Usage
const influence = await calculateInfluence('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')

console.log('Influence Metrics:')
console.log('  Followers:', influence.followerCount)
console.log('  Following:', influence.followingCount)
console.log('  Mutual:', influence.mutualConnectionsCount)
console.log('  Attestations received:', influence.attestationsReceived)
console.log('  Influence score:', influence.influenceScore)
```

## Privacy Considerations

### Public vs Private Social Data

All BAP attestations are **permanently public** on the blockchain:

**Public Information**:
- Who you follow
- Who follows you
- All attestations given/received
- Timeline of social activity
- Identity connections

**Privacy Strategies**:

1. **Multiple Identities**: Use different identities for different contexts
```typescript
const personalIdentity = deriveIdentitySigningKey(masterKey, 0)
const professionalIdentity = deriveIdentitySigningKey(masterKey, 1)
const anonymousIdentity = deriveIdentitySigningKey(masterKey, 2)
```

2. **Selective Following**: Only follow publicly
```typescript
// Public follow for discoverable connections
await followIdentity(publicIdentity, theirKey, paymentKey)

// Private connections managed off-chain or via encryption
```

3. **Attestation Privacy**: Use encrypted attestations for sensitive data
```typescript
// Public attestation
const publicAttestation = 'urn:bap:social:follow'

// Private/encrypted attestation (data off-chain)
const privateAttestation = 'urn:myapp:private:connection'
// Actual connection data stored encrypted elsewhere
```

### Anonymity Patterns

```typescript
// Create anonymous identity
const anonymousIdentity = deriveIdentitySigningKey(
  PrivateKey.fromRandom(), // New master key
  0
)

// Don't link to other identities
// Don't set identifying attributes
// Use Tor for transaction broadcast
// Use mixed payment UTXOs
```

## 🧪 Hands-On Exercise

### Exercise 1: Build a Social Network Dashboard

```typescript
// social-dashboard.ts
interface DashboardData {
  myProfile: any
  following: any[]
  followers: any[]
  mutualConnections: any[]
  suggestedConnections: any[]
  influenceMetrics: InfluenceMetrics
}

async function buildDashboard(
  myAddress: string
): Promise<DashboardData> {
  console.log('Building social dashboard for:', myAddress)

  // Fetch all data in parallel
  const [
    profile,
    followingKeys,
    followerAddresses,
    influence
  ] = await Promise.all([
    getProfile(myAddress),
    getFollowing(myAddress),
    getFollowers(deriveIdentityKey(myAddress)),
    calculateInfluence(myAddress)
  ])

  // Get profiles for following
  const following = await Promise.all(
    followingKeys.map(async (key) => {
      // Would need to resolve key to address
      return await getProfile(/* address */)
    })
  )

  // Get profiles for followers
  const followers = await Promise.all(
    followerAddresses.map(address => getProfile(address))
  )

  // Calculate mutual connections
  const followingSet = new Set(followingKeys)
  const mutualAddresses = followerAddresses.filter(addr =>
    followingSet.has(deriveIdentityKey(addr))
  )

  const mutualConnections = await Promise.all(
    mutualAddresses.map(addr => getProfile(addr))
  )

  // Get connection suggestions
  const suggested = await suggestConnections(myAddress, 5)
  const suggestedConnections = await Promise.all(
    suggested.map(s => getProfile(s.address))
  )

  return {
    myProfile: profile,
    following,
    followers,
    mutualConnections,
    suggestedConnections,
    influenceMetrics: influence
  }
}

// Usage
const dashboard = await buildDashboard('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')

console.log('\n📊 Social Dashboard')
console.log('\n👤 Profile:', dashboard.myProfile.name)
console.log('\n📈 Influence Score:', dashboard.influenceMetrics.influenceScore)
console.log('\n👥 Following:', dashboard.following.length)
console.log('\n👥 Followers:', dashboard.followers.length)
console.log('\n🤝 Mutual:', dashboard.mutualConnections.length)
console.log('\n💡 Suggestions:', dashboard.suggestedConnections.length)
```

### Exercise 2: Social Feed Generator

```typescript
// social-feed.ts
interface FeedItem {
  type: 'follow' | 'post' | 'attestation'
  from: string
  fromName: string
  to?: string
  toName?: string
  content?: string
  timestamp: number
  txid: string
}

async function generateSocialFeed(
  myAddress: string,
  limit: number = 20
): Promise<FeedItem[]> {
  const following = await getFollowing(myAddress)
  const feedItems: FeedItem[] = []

  // Get activity from people I follow
  for (const followingKey of following) {
    // Get their attestations (social activity)
    const attestations = await getAttestations(/* address */)

    for (const att of attestations) {
      if (att.urn === 'urn:bap:social:follow') {
        feedItems.push({
          type: 'follow',
          from: att.attesterAddress,
          fromName: att.attesterName || 'Unknown',
          to: att.attesteeAddress,
          toName: att.attesteeName || 'Unknown',
          timestamp: att.timestamp,
          txid: att.txid
        })
      }
    }
  }

  // Sort by timestamp
  feedItems.sort((a, b) => b.timestamp - a.timestamp)

  return feedItems.slice(0, limit)
}

// Usage
const feed = await generateSocialFeed('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', 20)

console.log('\n📰 Social Feed')
feed.forEach(item => {
  const date = new Date(item.timestamp * 1000).toLocaleString()

  if (item.type === 'follow') {
    console.log(`\n${date}`)
    console.log(`${item.fromName} followed ${item.toName}`)
  }
})
```

### Exercise 3: Connection Strength Calculator

```typescript
// connection-strength.ts
interface ConnectionStrength {
  isMutual: boolean
  sharedConnections: number
  sharedAttestations: number
  interactionCount: number
  strengthScore: number
}

async function calculateConnectionStrength(
  address1: string,
  address2: string
): Promise<ConnectionStrength> {
  const [
    following1,
    following2,
    attestations1
  ] = await Promise.all([
    getFollowing(address1),
    getFollowing(address2),
    getAttestations(address1)
  ])

  const key2 = deriveIdentityKey(address2)

  // Check if mutual
  const isMutual = following1.includes(key2) &&
    following2.includes(deriveIdentityKey(address1))

  // Count shared connections
  const set1 = new Set(following1)
  const sharedConnections = following2.filter(k => set1.has(k)).length

  // Count attestations between them
  const sharedAttestations = attestations1.filter(
    att => att.attesteeIdentityKey === key2
  ).length

  // Calculate strength score
  const strengthScore =
    (isMutual ? 50 : 0) +
    (sharedConnections * 5) +
    (sharedAttestations * 10)

  return {
    isMutual,
    sharedConnections,
    sharedAttestations,
    interactionCount: sharedAttestations,
    strengthScore
  }
}

// Usage
const strength = await calculateConnectionStrength(
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
)

console.log('Connection Strength:')
console.log('  Mutual:', strength.isMutual ? '✅' : '❌')
console.log('  Shared connections:', strength.sharedConnections)
console.log('  Attestations:', strength.sharedAttestations)
console.log('  Strength score:', strength.strengthScore)
```

## Best Practices

1. **Cache social data**: Query APIs sparingly, cache results
2. **Batch queries**: Fetch multiple profiles in parallel
3. **Handle deletions**: Respect unfollow/block attestations
4. **Rate limit**: Don't spam follow/unfollow transactions
5. **Privacy first**: Consider multiple identities for privacy
6. **Verify attestations**: Always validate cryptographic signatures
7. **Handle rotations**: Follow rotation chains to current identity

## Quiz Questions

1. What is the URN for following someone?
2. How do you unfollow someone?
3. What makes two identities mutual connections?
4. How can you find common connections between two people?
5. Why is all social data public on BAP?
6. How can you maintain privacy with public social graphs?
7. What factors contribute to influence scores?

## What's Next

You've completed the BAP Identity module. You now understand:
- Key derivation for BAP identities
- Creating and managing profiles
- Attestations and verification
- Identity rotation
- Social graphs and connections

Next steps:
- **Module 7: 1Sat Ordinals** - NFTs with BAP attribution
- **Module 8: Authentication Systems** - Bitcoin-based auth
- **Build your own social network** using BAP

## Additional Resources

- [BSocial Platform](https://bsocial.sigmaidentity.com/) - Live BAP social network
- [Sigma Identity Docs](https://docs.sigmaidentity.com/) - API documentation
- [BAP Social Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md#social-attestations)
- [Graph Theory Basics](https://en.wikipedia.org/wiki/Social_network_analysis)

---

💡 **Key Takeaway**: BAP transforms Bitcoin into a global, decentralized social network. Your connections, reputation, and identity are portable across all applications and truly owned by you - not any company.
