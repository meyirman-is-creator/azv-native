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
    errorTitle: 'Ошибка:',
    errorMessage: 'не удалось получить данные.',
    manualLockTitle: 'Как закрыть автомобиль вручную?',
    instructions: [
      '1. Заглушить двигатель.',
      '2. Перевести селектор АКПП в положение P.',
      '3. Открыть водительскую дверь и выйти из машины.',
      '4. Перевести флажок блокировки замка водительской двери в закрытое положение, закрыть водительскую дверь и убедиться, что замок двери заперт.',
      '5. Проделать аналогичную операцию с замками остальных дверей.',
    ],
    warningTitle: 'ВАЖНО!',
    warningText: 'Обязательно отправьте фото салона, кузова и селфи на почту',
    callSupport: 'Позвонить в поддержку',
    tryAgain: 'Попробовать снова',
    checkingConnection: 'Проверка соединения...',
    emailSubject: 'Необходима помощь с автомобилем',
    emailBody: 'Здравствуйте! У меня проблемы с автомобилем. Прикладываю фото салона, кузова и селфи как требуется.',
  },
  kz: {
    errorTitle: 'Қате:',
    errorMessage: 'деректерді алу мүмкін болмады.',
    manualLockTitle: 'Автомобильді қолмен қалай жабуға болады?',
    instructions: [
      '1. Қозғалтқышты сөндіріңіз.',
      '2. АКПП селекторын P күйіне ауыстырыңыз.',
      '3. Жүргізуші есігін ашып, машинадан шығыңыз.',
      '4. Жүргізуші есігінің құлпын жабық күйге ауыстырып, жүргізуші есігін жабыңыз және есік құлпының жабық екеніне көз жеткізіңіз.',
      '5. Қалған есіктердің құлыптарымен осындай операцияны жасаңыз.',
    ],
    warningTitle: 'МАҢЫЗДЫ!',
    warningText: 'Салонның, кузовтың және селфи фотосын міндетті түрде поштаға жіберіңіз',
    callSupport: 'Қолдау қызметіне қоңырау шалу',
    tryAgain: 'Қайта көріңіз',
    checkingConnection: 'Байланысты тексеру...',
    emailSubject: 'Автомобильмен байланысты көмек қажет',
    emailBody: 'Сәлеметсіз бе! Менде автомобильмен байланысты проблемалар бар. Талап етілгендей салон, кузов және селфи фотоларын тіркеп отырмын.',
  },
  en: {
    errorTitle: 'Error:',
    errorMessage: 'failed to retrieve data.',
    manualLockTitle: 'How to lock the car manually?',
    instructions: [
      '1. Turn off the engine.',
      '2. Move the automatic transmission selector to position P.',
      '3. Open the driver\'s door and exit the vehicle.',
      '4. Move the driver\'s door lock flag to the closed position, close the driver\'s door and make sure the door lock is locked.',
      '5. Perform the same operation with the locks of other doors.',
    ],
    warningTitle: 'IMPORTANT!',
    warningText: 'Be sure to send photos of the interior, body and selfie to',
    callSupport: 'Call Support',
    tryAgain: 'Try Again',
    checkingConnection: 'Checking connection...',
    emailSubject: 'Need help with the car',
    emailBody: 'Hello! I have problems with the car. I am attaching photos of the interior, body and selfie as required.',
  },
  zh: {
    errorTitle: '错误：',
    errorMessage: '无法获取数据。',
    manualLockTitle: '如何手动锁车？',
    instructions: [
      '1. 关闭发动机。',
      '2. 将自动变速器选择器移至P位置。',
      '3. 打开驾驶员车门并离开车辆。',
      '4. 将驾驶员车门锁旗移至关闭位置，关闭驾驶员车门并确保车门锁已锁定。',
      '5. 对其他车门的锁执行相同的操作。',
    ],
    warningTitle: '重要！',
    warningText: '请务必将内饰、车身和自拍照片发送至',
    callSupport: '联系支持',
    tryAgain: '重试',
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

  const handleEmailSupport = () => {
    const email = 'team@azvmotors.kz';
    const subject = t.emailSubject;
    const body = t.emailBody;
    
    const url = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    Linking.openURL(url).catch(err => console.error('Error opening email:', err));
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

        {/* Manual Lock Instructions */}
        <View style={styles.instructionsSection}>
          <Text style={styles.sectionTitle}>{t.manualLockTitle}</Text>
          <View style={styles.instructionsContainer}>
            {t.instructions.map((instruction, index) => (
              <Text key={index} style={styles.instructionText}>
                {instruction}
              </Text>
            ))}
          </View>
        </View>

        {/* Warning with Email */}
        <View style={styles.warningContainer}>
          <Text style={styles.warningIcon}>⚠️</Text>
          <View style={styles.warningTextContainer}>
            <Text style={styles.warningTitle}>{t.warningTitle}</Text>
            <Text style={styles.warningText}>
              {t.warningText}{' '}
              <Text style={styles.emailLink} onPress={handleEmailSupport}>
                team@azvmotors.kz
              </Text>
            </Text>
          </View>
        </View>

        {/* Support Button */}
        <TouchableOpacity
          style={styles.supportButton}
          onPress={handlePhoneCall}
          activeOpacity={0.7}
        >
          <Text style={styles.supportButtonText}>📞 {t.callSupport}</Text>
          <Text style={styles.supportButtonPhone}>+7 (706) 607-0006</Text>
        </TouchableOpacity>

        {/* Try Again Button */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.tryAgainButton, isRetrying && styles.tryAgainButtonDisabled]}
            onPress={isRetrying ? undefined : onTryAgain}
            activeOpacity={isRetrying ? 1 : 0.8}
            disabled={isRetrying}
          >
            {isRetrying ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color="#FFFFFF" style={styles.loadingIndicator} />
                <Text style={styles.tryAgainButtonText}>{t.checkingConnection}</Text>
              </View>
            ) : (
              <Text style={styles.tryAgainButtonText}>{t.tryAgain}</Text>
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
    marginBottom: 30,
    paddingBottom: 20,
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
  instructionsSection: {
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 15,
    lineHeight: 28,
  },
  instructionsContainer: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
  },
  instructionText: {
    fontSize: 15,
    color: '#333333',
    lineHeight: 22,
    marginBottom: 10,
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    backgroundColor: '#FFEBEE',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F44336',
    marginBottom: 20,
  },
  warningIcon: {
    fontSize: 24,
    marginRight: 12,
    marginTop: 2,
  },
  warningTextContainer: {
    flex: 1,
  },
  warningTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#D32F2F',
    marginBottom: 8,
  },
  warningText: {
    fontSize: 15,
    color: '#333333',
    lineHeight: 21,
  },
  emailLink: {
    color: '#967642',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  supportButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#967642',
    borderRadius: 8,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginBottom: 15,
  },
  supportButtonText: {
    color: '#967642',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 4,
  },
  supportButtonPhone: {
    color: '#967642',
    fontSize: 15,
    fontWeight: '400',
  },
  buttonContainer: {
    paddingBottom: 10,
    paddingTop: 5,
  },
  tryAgainButton: {
    backgroundColor: '#967642',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginHorizontal: 0,
  },
  tryAgainButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  tryAgainButtonDisabled: {
    backgroundColor: '#B8906B',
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
