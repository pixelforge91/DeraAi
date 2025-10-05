import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import {
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';
import Animated, {
    FadeIn,
    FadeOut,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- Types ---

type ChatMode = 'training' | 'coding' | 'image';

type Message = {
  id: string;
  text: string;
  sender: 'user' | 'bot' | 'system';
  timestamp: Date;
  code?: string;
  language?: string;
  imageUrl?: string;
};

type Chat = {
    id: string;
    title: string;
    messages: Message[];
    timestamp: Date;
    mode: ChatMode;
};

type ThemeContextType = {
  isDark: boolean;
  toggleTheme: () => void;
};

type TrainingState = 'initial' | 'prompted' | 'active' | 'inactive';

// --- Configuration ---

const COLORS = {
  DARK_BG: '#0A0E1A',
  DARK_SURFACE: '#1A1F35',
  DARK_CARD: '#252B42',
  DARK_TEXT: '#FFFFFF',
  DARK_MUTED: '#8B92B0',
  DARK_BORDER: '#2D3348',
  
  LIGHT_BG: '#F8F9FC',
  LIGHT_SURFACE: '#FFFFFF',
  LIGHT_CARD: '#F1F3F8',
  LIGHT_TEXT: '#1A1D2E',
  LIGHT_MUTED: '#6B7280',
  LIGHT_BORDER: '#E5E7EB',

  // Mode Colors
  TRAINING: '#3B82F6',
  CODING: '#10B981',
  IMAGE: '#8B5CF6',
  
  ERROR: '#EF4444',
  WARNING: '#F59E0B',
};

const TRAINING_DATA = [
    { question: 'What is the first and second most populated country', answer: ['China and India'] },
    { question: 'What is the largest animal in the world?', answer: ['blue whale', 'whale'] },
    { question: 'What chemical element has the symbol O?', answer: ['oxygen'] },
];

const TRAINING_PROMPT = "Hi There, you're among the first users of the ChatBox so youve been giving special priviledges to be among the Trainers. (Reply 'Yes' or 'No') if you want to Accept or Decline";

// --- Context ---

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const colorScheme = useColorScheme();
  const [isDark, setIsDark] = useState(colorScheme === 'dark');

  useEffect(() => {
    setIsDark(colorScheme === 'dark');
  }, [colorScheme]);

  const toggleTheme = useCallback(() => {
    setIsDark(prev => !prev);
    Haptics.selectionAsync();
  }, []);

  return <ThemeContext.Provider value={{ isDark, toggleTheme }}>{children}</ThemeContext.Provider>;
};

const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};

// --- Bot Response Logic ---

const getTrainingResponse = (
  input: string, 
  trainingState: TrainingState, 
  setTrainingState: (state: TrainingState) => void, 
  currentQuestionIndex: React.MutableRefObject<number>
): string => {
  const lower = input.toLowerCase().trim();
  
  if (trainingState === 'initial' || trainingState === 'prompted' || trainingState === 'inactive') {
    if (lower.includes('yes') || lower.includes('start')) {
      setTrainingState('active');
      currentQuestionIndex.current = 0;
      return TRAINING_DATA[0].question;
    } else if (lower.includes('no') || lower.includes('stop')) {
      setTrainingState('inactive');
      return "No problem! Type 'Yes' anytime to start training.";
    }
    return TRAINING_PROMPT;
  }

  if (trainingState === 'active') {
    const questionData = TRAINING_DATA[currentQuestionIndex.current];
    
    if (questionData.answer.includes(lower)) {
      currentQuestionIndex.current++;
      
      if (currentQuestionIndex.current < TRAINING_DATA.length) {
        return `✓ Correct! Next: ${TRAINING_DATA[currentQuestionIndex.current].question}`;
      } else {
        setTrainingState('inactive');
        return "Thanks for your time. Type 'Yes' to restart.";
      }
    } else {
      const correct = questionData.answer[0];
      currentQuestionIndex.current++;
      if (currentQuestionIndex.current >= TRAINING_DATA.length) {
        setTrainingState('inactive');
        return `The answer was "${correct}". Training complete!`;
      }
      return `Not quite. It's "${correct}". Next: ${TRAINING_DATA[currentQuestionIndex.current].question}`;
    }
  }

  return "Type 'Yes' to start training!";
};

const getCodingResponse = (input: string): { text: string; code?: string; language?: string } => {
  const lower = input.toLowerCase();
  
  if (lower.includes('hello') || lower.includes('hi')) {
    return { text: "Hello! I'm your Web3 coding assistant. Let's write, Debug, and build the next cool App or webesite" };
  }
  
  if (lower.includes('python') || lower.includes('function') || lower.includes('Explain')) {
    return {
      text: "Here's a Python code example:",
      code: `def greet(name):
    """Greet someone by name"""
    return f"Hello, {name}!"

# Usage
print(greet("Developer"))`,
      language: 'python'
    };
  }
  
  if (lower.includes('react') || lower.includes('component') || lower.includes('React Web App')) {
    return {
      text: "Here's a React component:",
      code: `import React, { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);
  
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>
        Increment
      </button>
    </div>
  );
}`,
      language: 'javascript'
    };
  }
  
  return { 
    text: "I can help with Python, JavaScript, React, and more. Try asking me to write a function or explain a concept!" 
  };
};

const getImageResponse = (input: string): { text: string; imageUrl?: string } => {
  const lower = input.toLowerCase();
  
  if (lower.includes('hello') || lower.includes('hi')) {
    return { text: " Hi! I'm your image generation assistant. Describe an image and I'll create it! i Apologise if responses are not accurate I'm stil in the Development procces" };
  }
  
  // Simulate image generation
  if (lower.includes('sunset') || lower.includes('beach')) {
    return {
      text: "🎨 Generated: Sunset Beach Scene",
      imageUrl: 'assets/images/react-logo@2x.png'
    };
  }
  
  if (lower.includes('mountain') || lower.includes('landscape')) {
    return {
      text: "🎨 Generated: Mountain Landscape",
      imageUrl: 'assets/images/splash-icon.png'
    };
  }
  
  if (lower.includes('city') || lower.includes('urban')) {
    return {
      text: "🎨 Generated: City Skyline",
      imageUrl: 'assets/images/react-logo@3x.png'
    };
  }
  
  return { text: "Describe what you'd like me to generate! Try: sunset, mountain, city, forest, or ocean." };
};

// --- Custom Hook ---

const useChatLogic = () => {
  const [chatMode, setChatMode] = useState<ChatMode>('training');
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', text: TRAINING_PROMPT, sender: 'bot', timestamp: new Date() }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [savedChats, setSavedChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState(Date.now().toString());
  const [trainingState, setTrainingState] = useState<TrainingState>('initial');
  const currentQuestionIndex = useRef<number>(-1);

  // 🌐 Load saved chats on mount
  useEffect(() => {
    const loadSavedChats = async () => {
      try {
        const stored = await AsyncStorage.getItem('savedChats');
        if (stored) setSavedChats((JSON.parse(stored) as Chat[]).map((chat: Chat) => ({
  ...chat,
  timestamp: new Date(chat.timestamp),
  messages: chat.messages.map((m: Message) => ({ ...m, timestamp: new Date(m.timestamp) }))
})));
      } catch (err) {
        console.log('Failed to load chats', err);
      }
    };
    loadSavedChats();
  }, []);

  // 💾 Save chats when updated
  useEffect(() => {
    AsyncStorage.setItem('savedChats', JSON.stringify(savedChats)).catch(console.log);
  }, [savedChats]);

  const getModeColor = useCallback(() => {
    switch (chatMode) {
      case 'training': return COLORS.TRAINING;
      case 'coding': return COLORS.CODING;
      case 'image': return COLORS.IMAGE;
    }
  }, [chatMode]);

  const saveCurrentChat = useCallback(() => {
    if (messages.length <= 1) return;
    const title = messages.find(m => m.sender === 'user')?.text?.substring(0, 30) || 'New Chat';
    const chat: Chat = {
      id: currentChatId,
      title,
      messages,
      timestamp: new Date(),
      mode: chatMode,
    };
    setSavedChats(prev => {
      const updated = [chat, ...prev.filter(c => c.id !== currentChatId)];
      return updated;
    });
  }, [messages, chatMode, currentChatId]);

  // 🆕 Start a new chat
  const newChat = useCallback(() => {
    saveCurrentChat();
    setMessages([{ id: Date.now().toString(), text: TRAINING_PROMPT, sender: 'bot', timestamp: new Date() }]);
    setCurrentChatId(Date.now().toString());
    setTrainingState('initial');
    currentQuestionIndex.current = -1;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [saveCurrentChat]);

  // 🗑️ Delete a saved chat
  const deleteChat = useCallback((id: string) => {
    Alert.alert('Delete Chat', 'Are you sure you want to delete this chat?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setSavedChats(prev => prev.filter(c => c.id !== id));
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  }, []);

  const switchMode = useCallback((newMode: ChatMode) => {
    saveCurrentChat();
    setChatMode(newMode);
    setCurrentChatId(Date.now().toString());
    setTrainingState('initial');
    currentQuestionIndex.current = -1;

    const welcome =
      newMode === 'training'
        ? TRAINING_PROMPT
        : newMode === 'coding'
        ? '💻 Coding Mode Active! I can help you write, debug, and understand code.'
        : '🎨 Image Generation Mode! Describe what you want to create.';
    setMessages([{ id: Date.now().toString(), text: welcome, sender: 'bot', timestamp: new Date() }]);
  }, [saveCurrentChat]);

  const sendMessage = useCallback(() => {
    if (!input.trim() || isTyping) return;
    const userMessage: Message = {
      id: Date.now().toString(),
      text: input,
      sender: 'user',
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    setTimeout(() => {
      setIsTyping(false);
      let botMessage: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        timestamp: new Date(),
        text: '',
      };

      switch (chatMode) {
        case 'training':
          botMessage.text = getTrainingResponse(input, trainingState, setTrainingState, currentQuestionIndex);
          break;
        case 'coding':
          const codingResp = getCodingResponse(input);
          botMessage = { ...botMessage, ...codingResp };
          break;
        case 'image':
          const imageResp = getImageResponse(input);
          botMessage = { ...botMessage, ...imageResp };
          break;
      }
      setMessages(prev => [...prev, botMessage]);
    }, 1000);
  }, [input, isTyping, chatMode, trainingState]);

  const loadChat = useCallback((chatId: string) => {
    const chat = savedChats.find(c => c.id === chatId);
    if (chat) {
      setMessages(chat.messages);
      setChatMode(chat.mode);
      setCurrentChatId(chatId);
    }
  }, [savedChats]);

  return {
    messages,
    input,
    setInput,
    isTyping,
    sendMessage,
    clearChat: newChat,
    savedChats,
    loadChat,
    deleteChat,
    chatMode,
    switchMode,
    getModeColor,
    currentChatId,
    newChat,
  };
};

// --- Components ---

const Beam: React.FC<{ delay: number; color: string }> = React.memo(({ delay, color }) => {
  const translateY = useSharedValue(0);

  useEffect(() => {
    translateY.value = withDelay(
      delay, 
      withRepeat(withTiming(-12, { duration: 400 }), -1, true)
    );
  }, [delay, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({ 
    transform: [{ translateY: translateY.value }],
    backgroundColor: color,
  }));

  return <Animated.View style={[styles.beam, animatedStyle]} />;
});

const TypingIndicator: React.FC<{ color: string }> = ({ color }) => {
  const { isDark } = useTheme();
  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.messageRow}>
      <View style={[styles.avatar, { backgroundColor: color }]}>
        <Feather name="cpu" size={18} color="#fff" />
      </View>
      <View style={[styles.bubble, isDark ? styles.bubbleDark : styles.bubbleLight, styles.typingBubble]}>
        <View style={styles.typingIndicator}>
          <Beam delay={0} color={color} />
          <Beam delay={150} color={color} />
          <Beam delay={300} color={color} />
        </View>
      </View>
    </Animated.View>
  );
};

const CodeBlock: React.FC<{ code: string; language?: string }> = ({ code, language }) => {
  const { isDark } = useTheme();
  return (
    <View style={[styles.codeBlock, isDark ? styles.codeBlockDark : styles.codeBlockLight]}>
      <View style={styles.codeHeader}>
        <Text style={[styles.codeLanguage, isDark ? styles.textMuted : styles.textMutedLight]}>
          {language || 'code'}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text style={[styles.codeText, isDark ? styles.textWhite : styles.textDark]}>
          {code}
        </Text>
      </ScrollView>
    </View>
  );
};

const ImagePreview: React.FC<{ url: string }> = ({ url }) => {
  const { isDark } = useTheme();
  return (
    <View style={[styles.imageContainer, isDark ? styles.imageContainerDark : styles.imageContainerLight]}>
      <View style={styles.imagePlaceholder}>
        <Feather name="image" size={48} color={COLORS.IMAGE} />
        <Text style={[styles.imageUrl, isDark ? styles.textMuted : styles.textMutedLight]}>
          {url}
        </Text>
      </View>
    </View>
  );
};

const MessageBubble: React.FC<{ item: Message; modeColor: string }> = React.memo(({ item, modeColor }) => {
  const { isDark } = useTheme();
  const isUser = item.sender === 'user';

  return (
    <Animated.View
      entering={FadeIn.duration(300)}
      exiting={FadeOut}
      style={[styles.messageRow, isUser && styles.messageRowReverse]}
    >
      <View style={[styles.avatar, { backgroundColor: isUser ? modeColor : (isDark ? COLORS.DARK_CARD : COLORS.LIGHT_CARD) }]}>
        <Feather name={isUser ? 'user' : 'cpu'} size={18} color={isUser ? '#fff' : modeColor} />
      </View>
      <View style={{ flex: 1, maxWidth: '75%' }}>
        <View style={[
          styles.bubble,
          isUser ? { backgroundColor: modeColor } : (isDark ? styles.bubbleDark : styles.bubbleLight)
        ]}>
          <Text style={[styles.messageText, isUser ? styles.textWhite : (isDark ? styles.textWhite : styles.textDark)]}>
            {item.text}
          </Text>
          <Text style={[styles.timestamp, isUser && styles.timestampUser]}>
            {item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
        {item.code && <CodeBlock code={item.code} language={item.language} />}
        {item.imageUrl && <ImagePreview url={item.imageUrl} />}
      </View>
    </Animated.View>
  );
});

const ModeSelector: React.FC<{ 
  currentMode: ChatMode; 
  onSelect: (mode: ChatMode) => void;
  onClose: () => void;
}> = ({ currentMode, onSelect, onClose }) => {
  const { isDark } = useTheme();
  
  const modes: { id: ChatMode; icon: string; title: string; desc: string; color: string }[] = [
    { id: 'training', icon: 'book', title: 'General', desc: 'Help train the AI', color: COLORS.TRAINING },
    { id: 'coding', icon: 'code', title: 'Coding', desc: 'Write and debug code', color: COLORS.CODING },
    { id: 'image', icon: 'image', title: 'Image Gen', desc: 'Create AI images', color: COLORS.IMAGE },
  ];

  return (
    <View style={[styles.modeSelector, isDark ? styles.modeSelectorDark : styles.modeSelectorLight]}>
      <View style={styles.modeSelectorHeader}>
        <Text style={[styles.modeSelectorTitle, isDark ? styles.textWhite : styles.textDark]}>
          Select Mode
        </Text>
        <TouchableOpacity onPress={onClose}>
          <Feather name="x" size={24} color={isDark ? COLORS.DARK_TEXT : COLORS.LIGHT_TEXT} />
        </TouchableOpacity>
      </View>
      {modes.map(mode => (
        <TouchableOpacity
          key={mode.id}
          onPress={() => { onSelect(mode.id); onClose(); }}
          style={[
            styles.modeOption,
            currentMode === mode.id && { backgroundColor: mode.color + '20', borderColor: mode.color }
          ]}
        >
          <View style={[styles.modeIcon, { backgroundColor: mode.color }]}>
            <Feather name={mode.icon as any} size={24} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.modeTitle, isDark ? styles.textWhite : styles.textDark]}>
              {mode.title}
            </Text>
            <Text style={[styles.modeDesc, isDark ? styles.textMuted : styles.textMutedLight]}>
              {mode.desc}
            </Text>
          </View>
          {currentMode === mode.id && (
            <Feather name="check-circle" size={20} color={mode.color} />
          )}
        </TouchableOpacity>
      ))}
    </View>
  );
};

const Sidebar: React.FC<{
  savedChats: Chat[];
  currentChatId: string;
  loadChat: (id: string) => void;
  onClose: () => void;
  onModeSelect: () => void;
  newChat: () => void; // <-- Add this prop
}> = ({ savedChats, currentChatId, loadChat, onClose, onModeSelect, newChat }) => {
  const { isDark } = useTheme();

  const getModeIcon = (mode: ChatMode) => {
    switch(mode) {
      case 'training': return 'book';
      case 'coding': return 'code';
      case 'image': return 'image';
    }
  };

  const getModeColor = (mode: ChatMode) => {
    switch(mode) {
      case 'training': return COLORS.TRAINING;
      case 'coding': return COLORS.CODING;
      case 'image': return COLORS.IMAGE;
    }
  };

  return (
    <View style={[styles.sidebar, isDark ? styles.sidebarDark : styles.sidebarLight]}>
      <View style={styles.sidebarHeader}>
        <Text style={[styles.sidebarTitle, isDark ? styles.textWhite : styles.textDark]}>
          SideBar
        </Text>
        <TouchableOpacity onPress={onClose}>
          <Feather name="x" size={24} color={isDark ? COLORS.DARK_TEXT : COLORS.LIGHT_TEXT} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={onModeSelect}
        style={[styles.modeSwitchBtn, isDark ? styles.modeSwitchBtnDark : styles.modeSwitchBtnLight]}
      >
        <Feather name="grid" size={20} color={COLORS.TRAINING} />
        <Text style={[styles.modeSwitchText, isDark ? styles.textWhite : styles.textDark]}>
          Switch Dera's
        </Text>
      </TouchableOpacity>

      {/* --- New Chat Button --- */}
      <TouchableOpacity
        style={[styles.newChatBtn, { backgroundColor: COLORS.TRAINING }]}
        onPress={() => { newChat(); onClose(); }}
      >
        <Feather name="plus" size={18} color="#fff" />
        <Text style={styles.newChatText}>Start New Chat</Text>
      </TouchableOpacity>

      <Text style={[styles.sectionTitle, isDark ? styles.textMuted : styles.textMutedLight]}>
        Saved Chats
      </Text>

      <FlatList
        data={savedChats}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => { loadChat(item.id); onClose(); }}
            style={[
              styles.chatItem,
              isDark ? styles.chatItemDark : styles.chatItemLight,
              item.id === currentChatId && { borderLeftColor: getModeColor(item.mode), borderLeftWidth: 3 }
            ]}
          >
            <View style={[styles.chatIcon, { backgroundColor: getModeColor(item.mode) }]}>
              <Feather name={getModeIcon(item.mode) as any} size={16} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text 
                numberOfLines={1}
                style={[styles.chatTitle, isDark ? styles.textWhite : styles.textDark]}
              >
                {item.title}
              </Text>
              <Text style={[styles.chatTime, isDark ? styles.textMuted : styles.textMutedLight]}>
                {item.timestamp.toLocaleDateString()}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const Header: React.FC<{ 
  mode: ChatMode;
  modeColor: string;
  onClear: () => void;
  onMenu: () => void;
}> = ({ mode, modeColor, onClear, onMenu }) => {
  const { isDark, toggleTheme } = useTheme();

  const modeNames = { training: 'Training', coding: 'Coding', image: 'Image Gen' };

  return (
    <View style={[styles.header, { borderBottomColor: isDark ? COLORS.DARK_BORDER : COLORS.LIGHT_BORDER }]}>
      <View style={styles.headerLeft}>
        <TouchableOpacity onPress={onMenu} style={styles.menuBtn}>
          <Feather name="menu" size={24} color={isDark ? COLORS.DARK_TEXT : COLORS.LIGHT_TEXT} />
        </TouchableOpacity>
        <View style={[styles.headerIcon, { backgroundColor: modeColor }]}>
          <Feather name={mode === 'training' ? 'book' : mode === 'coding' ? 'code' : 'image'} size={20} color="#fff" />
        </View>
        <View>
          <Text style={[styles.headerTitle, isDark ? styles.textWhite : styles.textDark]}>
            {modeNames[mode]}
          </Text>
          <Text style={[styles.headerSubtitle, { color: modeColor }]}>
            Dera
          </Text>
        </View>
      </View>
      <View style={styles.headerRight}>
        <TouchableOpacity onPress={onClear} style={styles.headerBtn}>
          <Feather name="trash-2" size={20} color={COLORS.ERROR} />
        </TouchableOpacity>
        <TouchableOpacity onPress={toggleTheme} style={styles.headerBtn}>
          <Feather name={isDark ? 'sun' : 'moon'} size={20} color={isDark ? COLORS.WARNING : COLORS.LIGHT_MUTED} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const InputBar: React.FC<{
  input: string;
  setInput: (text: string) => void;
  onSend: () => void;
  isTyping: boolean;
  modeColor: string;
}> = ({ input, setInput, onSend, isTyping, modeColor }) => {
  const { isDark } = useTheme();
  
  const canSend = input.trim() && !isTyping;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.inputContainer, isDark ? styles.inputContainerDark : styles.inputContainerLight]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={isTyping ? "AI is thinking..." : "Type your message..."}
          placeholderTextColor={isDark ? COLORS.DARK_MUTED : COLORS.LIGHT_MUTED}
          style={[
            styles.input,
            isDark ? styles.inputDark : styles.inputLight
          ]}
          multiline
          editable={!isTyping}
          onSubmitEditing={canSend ? onSend : undefined}
        />
        <TouchableOpacity
          onPress={onSend}
          disabled={!canSend}
          style={[
            styles.sendBtn,
            { backgroundColor: canSend ? modeColor : (isDark ? COLORS.DARK_CARD : COLORS.LIGHT_BORDER) }
          ]}
        >
          <Feather 
            name="send" 
            size={20} 
            color={canSend ? '#fff' : (isDark ? COLORS.DARK_MUTED : COLORS.LIGHT_MUTED)} 
          />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

// --- Main App ---

const ChatApp = () => {
  const { 
    messages, input, setInput, isTyping, sendMessage, clearChat,
    savedChats, loadChat, chatMode, switchMode, getModeColor, currentChatId, newChat
  } = useChatLogic();
  
  const { isDark } = useTheme();
  const flatListRef = useRef<FlatList<Message>>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isModeSelectorOpen, setIsModeSelectorOpen] = useState(false);

  useEffect(() => {
    if (messages.length > 1) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages]);

  const modeColor = getModeColor();

  return (
    <SafeAreaView style={[styles.container, isDark ? styles.bgDark : styles.bgLight]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      
      <Header 
        mode={chatMode}
        modeColor={modeColor}
        onClear={clearChat}
        onMenu={() => setIsSidebarOpen(true)}
      />

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={({ item }) => <MessageBubble item={item} modeColor={modeColor} />}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.messagesList}
        ListFooterComponent={isTyping ? <TypingIndicator color={modeColor} /> : null}
      />

      <InputBar
        input={input}
        setInput={setInput}
        onSend={sendMessage}
        isTyping={isTyping}
        modeColor={modeColor}
      />

      {/* Sidebar */}
      {isSidebarOpen && (
        <TouchableOpacity 
          style={styles.overlay} 
          activeOpacity={1}
          onPress={() => setIsSidebarOpen(false)}
        />
      )}
      <Animated.View 
        style={[
          styles.sidebarWrapper,
          { transform: [{ translateX: isSidebarOpen ? 0 : -300 }] }
        ]}
      >
        <Sidebar 
          savedChats={savedChats}
          currentChatId={currentChatId}
          loadChat={loadChat}
          onClose={() => setIsSidebarOpen(false)}
          onModeSelect={() => {
            setIsSidebarOpen(false);
            setIsModeSelectorOpen(true);
          }}
          newChat={newChat} // <-- Pass newChat here
        />
      </Animated.View>

      {/* Mode Selector Modal */}
      {isModeSelectorOpen && (
        <>
          <TouchableOpacity 
            style={styles.overlay} 
            activeOpacity={1}
            onPress={() => setIsModeSelectorOpen(false)}
          />
          <View style={styles.modalContainer}>
            <ModeSelector 
              currentMode={chatMode}
              onSelect={switchMode}
              onClose={() => setIsModeSelectorOpen(false)}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
};

const App = () => (
  <ThemeProvider>
    <ChatApp />
  </ThemeProvider>
);

// --- Styles ---

const styles = StyleSheet.create({
  container: { flex: 1 },
  bgDark: { backgroundColor: COLORS.DARK_BG },
  bgLight: { backgroundColor: COLORS.LIGHT_BG },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuBtn: { padding: 4 },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerSubtitle: { fontSize: 12, marginTop: 2 },
  headerBtn: { 
    width: 36, 
    height: 36, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderRadius: 8,
  },

  // Messages
  messagesList: { padding: 16, paddingBottom: 20 },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 10,
  },
  messageRowReverse: { flexDirection: 'row-reverse' },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    borderRadius: 16,
    padding: 12,
    maxWidth: '100%',
  },
  bubbleDark: { backgroundColor: COLORS.DARK_CARD },
  bubbleLight: { backgroundColor: COLORS.LIGHT_CARD },
  typingBubble: { minWidth: 80, paddingVertical: 16 },
  messageText: { fontSize: 15, lineHeight: 22 },
  timestamp: {
    fontSize: 11,
    marginTop: 4,
    opacity: 0.6,
  },
  timestampUser: { textAlign: 'right' },
  textWhite: { color: COLORS.DARK_TEXT },
  textDark: { color: COLORS.LIGHT_TEXT },
  textMuted: { color: COLORS.DARK_MUTED },
  textMutedLight: { color: COLORS.LIGHT_MUTED },

  // Typing Indicator
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 20,
  },
  beam: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },

  // Code Block
  codeBlock: {
    borderRadius: 12,
    marginTop: 8,
    overflow: 'hidden',
  },
  codeBlockDark: {
    backgroundColor: COLORS.DARK_BG,
    borderWidth: 1,
    borderColor: COLORS.DARK_BORDER,
  },
  codeBlockLight: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: COLORS.LIGHT_BORDER,
  },
  codeHeader: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.DARK_BORDER,
  },
  codeLanguage: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    padding: 12,
    lineHeight: 20,
  },

  // Image Preview
  imageContainer: {
    marginTop: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
  imageContainerDark: {
    backgroundColor: COLORS.DARK_CARD,
    borderWidth: 1,
    borderColor: COLORS.DARK_BORDER,
  },
  imageContainerLight: {
    backgroundColor: COLORS.LIGHT_CARD,
    borderWidth: 1,
    borderColor: COLORS.LIGHT_BORDER,
  },
  imagePlaceholder: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  imageUrl: {
    fontSize: 11,
    marginTop: 8,
    textAlign: 'center',
  },

  // Input
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
  },
  inputContainerDark: {
    backgroundColor: COLORS.DARK_BG,
    borderTopColor: COLORS.DARK_BORDER,
  },
  inputContainerLight: {
    backgroundColor: COLORS.LIGHT_BG,
    borderTopColor: COLORS.LIGHT_BORDER,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    fontSize: 15,
  },
  inputDark: {
    backgroundColor: COLORS.DARK_CARD,
    color: COLORS.DARK_TEXT,
  },
  inputLight: {
    backgroundColor: COLORS.LIGHT_CARD,
    color: COLORS.LIGHT_TEXT,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Sidebar
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 10,
  },
  sidebarWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: 300,
    zIndex: 20,
  },
  sidebar: {
    flex: 1,
    padding: 20,
    paddingTop: 60,
  },
  sidebarDark: { backgroundColor: COLORS.DARK_SURFACE },
  sidebarLight: { backgroundColor: COLORS.LIGHT_SURFACE },
  sidebarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  sidebarTitle: { fontSize: 24, fontWeight: '700' },
  modeSwitchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    marginBottom: 24,
    gap: 12,
  },
  modeSwitchBtnDark: {
    backgroundColor: COLORS.DARK_CARD,
  },
  modeSwitchBtnLight: {
    backgroundColor: COLORS.LIGHT_CARD,
  },
  modeSwitchText: {
    fontSize: 16,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  chatItemDark: { backgroundColor: COLORS.DARK_CARD },
  chatItemLight: { backgroundColor: COLORS.LIGHT_CARD },
  chatIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  chatTime: { fontSize: 11 },
  newChatBtn: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 10,
  paddingVertical: 10,
  marginHorizontal: 10,
  marginBottom: 10,
},
newChatText: {
  color: '#fff',
  fontWeight: '600',
  marginLeft: 8,
},



  // Mode Selector
  modalContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  modeSelector: {
    width: '85%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 20,
  },
  modeSelectorDark: {
    backgroundColor: COLORS.DARK_SURFACE,
  },
  modeSelectorLight: {
    backgroundColor: COLORS.LIGHT_SURFACE,
  },
  modeSelectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modeSelectorTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  modeIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  modeDesc: {
    fontSize: 13,
  },
});

export default App;