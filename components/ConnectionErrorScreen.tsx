import React, { useState } from 'react';
import {
    ActivityIndicator,
    Image,
    Linking,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

type Language = 'ru' | 'kz' | 'en' | 'zh';

interface ConnectionErrorScreenProps {
  onTryAgain?: () => void;
  onManualInstructions?: () => void;
  isRetrying?: boolean;
}

const translations = {
  ru: {
    errorTitle: 'Ошибка.',
    errorMessage: 'Не удалось подключиться к серверу. Проверьте подключение к интернету на своем телефоне.',
    manualLockButton: 'Как закрыть авто вручную во время активной аренды',
    callSupport: 'Позвонить в поддержку',
    reload: 'Перезагрузить',
    checkingConnection: 'Проверка соединения...',
    emailSubject: 'Необходима помощь с автомобилем',
    emailBody: 'Здравствуйте! У меня проблемы с автомобилем. Прикладываю фото салона, кузова и селфи как требуется.',
  },
  kz: {
    errorTitle: 'Қате.',
    errorMessage: 'Серверге қосылу мүмкін болмады. Телефоныңызда интернет байланысын тексеріңіз.',
    manualLockButton: 'Белсенді жалдау кезінде автомобильді қолмен қалай жабуға болады',
    callSupport: 'Қолдау қызметіне қоңырау шалу',
    reload: 'Қайта жүктеу',
    checkingConnection: 'Байланысты тексеру...',
    emailSubject: 'Автомобильмен байланысты көмек қажет',
    emailBody: 'Сәлеметсіз бе! Менде автомобильмен байланысты проблемалар бар. Талап етілгендей салон, кузов және селфи фотоларын тіркеп отырмын.',
  },
  en: {
    errorTitle: 'Error.',
    errorMessage: 'Failed to connect to the server. Check your phone\'s internet connection.',
    manualLockButton: 'How to lock the car manually during an active rental',
    callSupport: 'Call support',
    reload: 'Reload',
    checkingConnection: 'Checking connection...',
    emailSubject: 'Need help with the car',
    emailBody: 'Hello! I have problems with the car. I am attaching photos of the interior, body and selfie as required.',
  },
  zh: {
    errorTitle: '错误。',
    errorMessage: '无法连接到服务器。请检查您手机的网络连接。',
    manualLockButton: '在租车期间如何手动锁车',
    callSupport: '联系支持',
    reload: '重新加载',
    checkingConnection: '正在检查连接...',
    emailSubject: '需要汽车方面的帮助',
    emailBody: '您好！我的汽车出现问题。我按要求附上内饰、车身和自拍照片。',
  },
};

const languageNames = {
  ru: 'Русский',
  kz: 'Қазақша',
  en: 'English',
  zh: '中文',
};

export const ConnectionErrorScreen: React.FC<ConnectionErrorScreenProps> = ({
  onTryAgain,
  onManualInstructions,
  isRetrying = false,
}) => {
  const [language, setLanguage] = useState<Language>('ru');
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);

  const t = translations[language];

  const handlePhoneCall = () => {
    Linking.openURL('tel:+77066070006');
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    setShowLanguageMenu(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#000000" barStyle="light-content" />
      
      {/* Header with Logo and Language Selector */}
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/logo-nbg.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>
        <TouchableOpacity 
          style={styles.languageButton}
          onPress={() => setShowLanguageMenu(!showLanguageMenu)}
          activeOpacity={0.7}
        >
          <Text style={styles.languageButtonText}>🌐 {languageNames[language]}</Text>
        </TouchableOpacity>
      </View>

      {/* Language Menu */}
      {showLanguageMenu && (
        <View style={styles.languageMenu}>
          {(Object.keys(languageNames) as Language[]).map((lang) => (
            <TouchableOpacity
              key={lang}
              style={[
                styles.languageMenuItem,
                language === lang && styles.languageMenuItemActive
              ]}
              onPress={() => handleLanguageChange(lang)}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.languageMenuItemText,
                language === lang && styles.languageMenuItemTextActive
              ]}>
                {languageNames[lang]}
              </Text>
              {language === lang && <Text style={styles.checkMark}>✓</Text>}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Content */}
      <ScrollView 
        style={styles.content} 
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Error Section */}
        <View style={styles.errorSection}>
          <Text style={styles.errorTitle}>{t.errorTitle}</Text>
          <Text style={styles.errorMessage}>{t.errorMessage}</Text>
        </View>

        {/* Кнопка: Как закрыть авто вручную во время активной аренды */}
        <TouchableOpacity
          style={styles.optionButton}
          onPress={onManualInstructions}
          activeOpacity={0.7}
        >
          <Text style={styles.optionButtonText}>{t.manualLockButton}</Text>
          <Text style={styles.optionButtonArrow}>›</Text>
        </TouchableOpacity>

        {/* Кнопка: Позвонить в поддержку */}
        <TouchableOpacity
          style={styles.optionButton}
          onPress={handlePhoneCall}
          activeOpacity={0.7}
        >
          <Text style={styles.optionButtonText}>📞 {t.callSupport}</Text>
          <Text style={styles.optionButtonArrow}>›</Text>
        </TouchableOpacity>

        {/* Кнопка: Перезагрузить */}
        <View style={styles.reloadButtonContainer}>
          <TouchableOpacity
            style={[styles.reloadButton, isRetrying && styles.reloadButtonDisabled]}
            onPress={isRetrying ? undefined : onTryAgain}
            activeOpacity={isRetrying ? 1 : 0.8}
            disabled={isRetrying}
          >
            {isRetrying ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color="#FFFFFF" style={styles.loadingIndicator} />
                <Text style={styles.reloadButtonText}>{t.checkingConnection}</Text>
              </View>
            ) : (
              <Text style={styles.reloadButtonText}>{t.reload}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    backgroundColor: '#000000',
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  logoContainer: {
    flex: 1,
    alignItems: 'center',
  },
  logoImage: {
    width: 120,
    height: 40,
  },
  languageButton: {
    backgroundColor: '#967642',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    position: 'absolute',
    right: 20,
  },
  languageButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  languageMenu: {
    backgroundColor: '#1A1A1A',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  languageMenuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  languageMenuItemActive: {
    backgroundColor: '#2A2A2A',
  },
  languageMenuItemText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '400',
  },
  languageMenuItemTextActive: {
    color: '#967642',
    fontWeight: '600',
  },
  checkMark: {
    color: '#967642',
    fontSize: 18,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 50,
  },
  errorSection: {
    marginBottom: 28,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  errorTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 16,
    color: '#666666',
    lineHeight: 22,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F5F5',
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  optionButtonText: {
    fontSize: 16,
    color: '#000000',
    fontWeight: '500',
    flex: 1,
  },
  optionButtonArrow: {
    fontSize: 22,
    color: '#999999',
    marginLeft: 8,
  },
  reloadButtonContainer: {
    paddingTop: 24,
    paddingBottom: 40,
  },
  reloadButton: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
  },
  reloadButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  reloadButtonDisabled: {
    backgroundColor: '#4A4A4A',
    opacity: 0.8,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingIndicator: {
    marginRight: 8,
  },
});

export default ConnectionErrorScreen;
