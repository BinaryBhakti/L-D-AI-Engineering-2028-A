const conversations = new Map()

// Optimize this for Isolation

// Databases 

export function getHistory(conversationId) {
    const history = conversations.get(conversationId) ?? []

    return [...history]
}

export function addMessage(conversationId, role, content) {
    if (!conversations.has(conversationId)) {
        conversations.set(conversationId, [])

    }

    const history = conversations.get(conversationId)

    history.push({
        role, content
    })


}


export function clearHistory() {
  
}


