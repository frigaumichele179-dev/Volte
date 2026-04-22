export const MOCK_USERS = [
  { id: "u1", name: "Chiara", avatar: "/images/avatar1.png", status: "Online" },
  { id: "u2", name: "Marco", avatar: "/images/avatar2.png", status: "Visto 5m fa" },
  { id: "u3", name: "Sofia", avatar: "/images/avatar3.png", status: "Scrivendo..." },
  { id: "u4", name: "Lorenzo", avatar: "/images/avatar4.png", status: "Online" },
  { id: "u5", name: "Alessia", avatar: "/images/avatar1.png", status: "Visto 1h fa" },
  { id: "u6", name: "Matteo", avatar: "/images/avatar2.png", status: "Online" },
  { id: "u7", name: "Giulia", avatar: "/images/avatar3.png", status: "Visto ieri" },
  { id: "u8", name: "Andrea", avatar: "/images/avatar4.png", status: "Online" },
];

export const MOCK_CHATS = [
  {
    id: "c1",
    isGroup: false,
    participants: ["u1"],
    lastMessage: { text: "Guarda questo video!", time: "10:30", isMine: false },
    unread: 2,
    messages: [
      { id: "m1", senderId: "u1", text: "Ehi, ci sei stasera?", time: "10:25" },
      { id: "m2", senderId: "me", text: "Sì, certo! Dove andiamo?", time: "10:28" },
      { id: "m3", senderId: "u1", text: "Guarda questo video! https://www.youtube.com/watch?v=dQw4w9WgXcQ", time: "10:30" }
    ]
  },
  {
    id: "c2",
    isGroup: true,
    name: "Serata Sushi 🍣",
    participants: ["u2", "u3", "u4"],
    lastMessage: { text: "Io porto il dolce", time: "Ieri", isMine: true },
    unread: 0,
    messages: [
      { id: "m4", senderId: "u2", text: "Ragazzi, confermato per le 20?", time: "Ieri 15:00" },
      { id: "m5", senderId: "u3", text: "Siii non vedo l'ora", time: "Ieri 15:05" },
      { id: "m6", senderId: "me", text: "Io porto il dolce", time: "Ieri 15:10" }
    ]
  },
  {
    id: "c3",
    isGroup: false,
    participants: ["u4"],
    lastMessage: { text: "Ahahah vero!", time: "Martedì", isMine: false },
    unread: 0,
    messages: [
      { id: "m7", senderId: "me", text: "Hai visto cosa è successo ieri?", time: "Martedì 09:00" },
      { id: "m8", senderId: "u4", text: "Ahahah vero!", time: "Martedì 09:05" }
    ]
  }
];

export const MOCK_STORIES = [
  {
    id: "s1",
    userId: "u1",
    imageUrl: "/images/story1.png",
    timeAgo: "2h fa",
    viewed: false
  },
  {
    id: "s2",
    userId: "u2",
    imageUrl: "/images/story2.png",
    timeAgo: "4h fa",
    viewed: false
  },
  {
    id: "s3",
    userId: "u3",
    imageUrl: "/images/story1.png",
    timeAgo: "5h fa",
    viewed: true
  }
];

export const MOCK_STREAMS = [
  {
    id: "l1",
    userId: "u1",
    title: "Chiacchiere notturne ✨",
    thumbnailUrl: "/images/live1.png",
    viewers: 124
  },
  {
    id: "l2",
    userId: "u4",
    title: "Gaming chill 🎮",
    thumbnailUrl: "/images/live2.png",
    viewers: 89
  }
];