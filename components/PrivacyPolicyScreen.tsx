import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface PrivacyPolicyScreenProps {
  isVisible: boolean;
  onClose: () => void;
  language?: "ru" | "en" | "kz";
}

export const PrivacyPolicyScreen: React.FC<PrivacyPolicyScreenProps> = ({
  isVisible,
  onClose,
  language = "ru",
}) => {
  const insets = useSafeAreaInsets();

  if (!isVisible) return null;

  const getContent = () => {
    switch (language) {
      case "en":
        return {
          title: "Privacy Policy",
          lastUpdated: "Last updated: December 2024",
          sections: [
            {
              title: "1. Information We Collect",
              content: "We collect information you provide directly to us, such as when you create an account, use our services, or contact us for support. This may include your name, phone number, email address, driver's license information, and payment details."
            },
            {
              title: "2. How We Use Your Information",
              content: "We use the information we collect to provide, maintain, and improve our services, process transactions, send you technical notices and support messages, and communicate with you about products, services, and promotional offers."
            },
            {
              title: "3. Information Sharing",
              content: "We do not sell, trade, or otherwise transfer your personal information to third parties without your consent, except as described in this privacy policy or as required by law."
            },
            {
              title: "4. Data Security",
              content: "We implement appropriate security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction."
            },
            {
              title: "5. Your Rights",
              content: "You have the right to access, update, or delete your personal information. You may also opt out of certain communications from us."
            },
            {
              title: "6. Contact Us",
              content: "If you have any questions about this privacy policy, please contact us at support@azvmotors.com"
            }
          ]
        };
      case "kz":
        return {
          title: "Құпиялылық саясаты",
          lastUpdated: "Соңғы жаңарту: желтоқсан 2024",
          sections: [
            {
              title: "1. Біз жинайтын ақпарат",
              content: "Біз сізден тікелей беретін ақпаратты жинаймыз, мысалы, аккаунт жасағанда, біздің қызметтерімізді пайдаланғанда немесе қолдау үшін бізге хабарласқанда. Бұған сіздің аты-жөніңіз, телефон нөміріңіз, электрондық пошта мекенжайыңыз, жүргізуші куәлігіңіз туралы ақпарат және төлем мәліметтеріңіз кіруі мүмкін."
            },
            {
              title: "2. Ақпаратыңызды қалай пайдаланамыз",
              content: "Біз жинаған ақпаратты қызметтерімізді қамтамасыз ету, сақтау және жақсарту, транзакцияларды өңдеу, сізге техникалық хабарландырулар мен қолдау хабарларын жіберу, өнімдер, қызметтер және жарнамалық ұсыныстар туралы сізбен байланысу үшін пайдаланамыз."
            },
            {
              title: "3. Ақпаратты бөлісу",
              content: "Біз сіздің жеке ақпаратыңызды сіздің келісіміңізсіз үшінші тұлғаларға сатпаймыз, саудаласпаймыз немесе басқа жолмен бермейміз, осы құпиялылық саясатында сипатталғандай немесе заң талап еткен жағдайларды қоспағанда."
            },
            {
              title: "4. Деректер қауіпсіздігі",
              content: "Біз сіздің жеке ақпаратыңызды рұқсатсыз кіру, өзгерту, жариялау немесе жоюдан қорғау үшін сәйкес қауіпсіздік шараларын енгіземіз."
            },
            {
              title: "5. Сіздің құқықтарыңыз",
              content: "Сіздің жеке ақпаратыңызға қол жеткізу, жаңарту немесе жою құқығыңыз бар. Сіз сондай-ақ бізден кейбір хабарламалардан бас тарта аласыз."
            },
            {
              title: "6. Бізбен байланысыңыз",
              content: "Осы құпиялылық саясаты туралы сұрақтарыңыз болса, бізге support@azvmotors.com мекенжайына хабарласыңыз"
            }
          ]
        };
      default: // Russian
        return {
          title: "Политика конфиденциальности",
          lastUpdated: "Последнее обновление: декабрь 2024",
          sections: [
            {
              title: "1. Информация, которую мы собираем",
              content: "Мы собираем информацию, которую вы предоставляете нам напрямую, например, при создании аккаунта, использовании наших услуг или обращении в службу поддержки. Это может включать ваше имя, номер телефона, адрес электронной почты, информацию о водительских правах и данные для платежей."
            },
            {
              title: "2. Как мы используем вашу информацию",
              content: "Мы используем собранную информацию для предоставления, поддержания и улучшения наших услуг, обработки транзакций, отправки технических уведомлений и сообщений поддержки, а также для связи с вами по поводу продуктов, услуг и рекламных предложений."
            },
            {
              title: "3. Передача информации",
              content: "Мы не продаем, не обмениваем и не передаем вашу личную информацию третьим лицам без вашего согласия, за исключением случаев, описанных в данной политике конфиденциальности или требуемых законом."
            },
            {
              title: "4. Безопасность данных",
              content: "Мы применяем соответствующие меры безопасности для защиты вашей личной информации от несанкционированного доступа, изменения, раскрытия или уничтожения."
            },
            {
              title: "5. Ваши права",
              content: "Вы имеете право на доступ, обновление или удаление вашей личной информации. Вы также можете отказаться от определенных сообщений от нас."
            },
            {
              title: "6. Свяжитесь с нами",
              content: "Если у вас есть вопросы по данной политике конфиденциальности, пожалуйста, свяжитесь с нами по адресу support@azvmotors.com"
            }
          ]
        };
    }
  };

  const content = getContent();

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{content.title}</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Content */}
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <Text style={styles.lastUpdated}>{content.lastUpdated}</Text>
          
          {content.sections.map((section, index) => (
            <View key={index} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionContent}>{section.content}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 20,
    backgroundColor: "#333",
  },
  headerTitle: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  lastUpdated: {
    color: "#888",
    fontSize: 14,
    marginBottom: 30,
    textAlign: "center",
  },
  section: {
    marginBottom: 25,
  },
  sectionTitle: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 10,
  },
  sectionContent: {
    color: "#ccc",
    fontSize: 14,
    lineHeight: 20,
  },
});
