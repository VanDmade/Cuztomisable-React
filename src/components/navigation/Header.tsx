import { useRouter } from 'expo-router';
import React from 'react';
import { Image, type ImageSourcePropType, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../contexts/AuthContext';
import { useNavigateTo } from '../../hooks/useNavigateTo';
import { useNavigationHistory } from '../../hooks/useNavigationHistory';
import { useConfig } from '../../providers/ConfigProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { imageDefault } from '../../theme/images';

type HeaderAction = {
	icon?: any;                // local image
	uri?: string;              // remote image
	onPress: () => void;
	render?: () => React.ReactNode; // custom render override
};

type Props = {
	title?: string;
	logo?: boolean;
	// The image for logo (left) - defaults to the theme's logo. Shown 40 tall at its own width, so a wide
	// banner shows wide rather than squeezed into a square.
	logoSource?: ImageSourcePropType;
	logoRight?: boolean;
	settings?: boolean;
	back?: boolean;
	onBack?: () => void;
	rightActions?: HeaderAction[];
	leftContent?: () => React.ReactNode;
	// For a bar placed right under it (e.g. FormTabs): leaves off the bottom line (the bar has its own) and the spare
	// space under the title, so the two sit together as one block
	borderless?: boolean;
};

export const Header: React.FC<Props> = ({
	title = null,
	logo = false,
	logoSource,
	logoRight = false,
	settings = false,
	back = false,
	onBack,
	rightActions = [],
	leftContent,
	borderless = false,
}) => {
	const theme = useTheme();
	const config = useConfig();
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const { pathname } = useNavigationHistory();
	const { user } = useAuth();

	const navigateTo = useNavigateTo();
	const goToHome = () => {
		if (pathname !== config.homeRoute) {
			navigateTo(config.homeRoute);
		}
	};

	// A bundled image's own width for logoSource at the logo's height - square when it can't be told (a URL)
	const logoSize = (() => {
		if (!logoSource) {
			return null;
		}
		const asset = Image.resolveAssetSource(logoSource as any);
		const ratio = asset?.width && asset?.height ? asset.width / asset.height : 1;
		return { height: styles.item.height, width: styles.item.height * ratio };
	})();

	const goToSettings = () => navigateTo('/(settings)');
	const goBack = () => onBack ? onBack() : router.back();

	// 🔥 Build default settings action (for backward compatibility)
	const defaultActions: HeaderAction[] = settings
		? [
				{
					uri: user?.image,
					icon: theme.image.profile,
					onPress: goToSettings,
				},
		  ]
		: [];

	const actions = [...rightActions, ...defaultActions];

	const Banner = config.headerBanner;

	return (
		<>
		<View
			style={[
				theme.styles.container,
				theme.styles.row,
				theme.styles.rowSpaceBetween,
				theme.styles.alignCenter,
				theme.styles.background,
				theme.utils.ptlg,
				theme.utils.pxmd,
				borderless
					// 8 below the status bar, the 40px row, 8 under it
					? { height: insets.top + 56, paddingTop: insets.top + 8, paddingBottom: 8 }
					: { height: 66 + insets.top, borderBottomColor: theme.color.border, borderBottomWidth: 1 },
			]}
		>
			{/* LEFT SIDE */}
			<View style={[theme.styles.row, theme.styles.alignCenter, { flex: 1, marginRight: 8 }]}>
				{leftContent ? leftContent() : (
					<>
						<TouchableOpacity onPress={goBack} activeOpacity={0.8}>
							{back && (
								<Image
									source={theme.image.back}
									style={[styles.item, { tintColor: theme.color.secondary }]}
									resizeMode="cover"
								/>
							)}
						</TouchableOpacity>

						{/* After the back button, when there's both */}
						<TouchableOpacity onPress={goToHome} activeOpacity={0.8} style={back && logo ? theme.utils.plsm : null}>
							{logo && (
								<Image
									source={logoSource ?? theme.image.logo}
									style={logoSize ?? styles.item}
									resizeMode="contain"
								/>
							)}
						</TouchableOpacity>

						{title && (
							<Text
								style={[
									theme.typography.variants.title,
									theme.utils.plsm,
								]}
							>
								{title}
							</Text>
						)}
					</>
				)}
			</View>

			{/* RIGHT SIDE */}
			<View style={[theme.styles.row, theme.styles.alignCenter]}>
				{logoRight && (
					<Image
						source={theme.image.logo}
						style={styles.logoRight}
						resizeMode="contain"
					/>
				)}
				{actions.map((action, index) => {
					// 🔥 Custom render override
					if (action.render) {
						return (
							<View key={index} style={theme.utils.plsm}>
								{action.render()}
							</View>
						);
					}

					return (
						<TouchableOpacity
							key={index}
							onPress={action.onPress}
							activeOpacity={0.8}
							style={theme.utils.plsm}
						>
							<Image
								source={
									action.uri
										? { uri: action.uri }
										: action.icon
								}
								style={[
									styles.item,
									{
										borderColor: theme.color.primary,
										borderWidth: action.uri ? 1 : 0,
										// An app's own default picture (not the package's outline) is in colour - left as it is
										tintColor: action.uri || (action.icon === theme.image.profile && theme.image.profile !== imageDefault.profile) ?
											undefined : theme.color.secondary,
									},
								]}
								resizeMode="cover"
							/>
						</TouchableOpacity>
					);
				})}
			</View>
		</View>
		{/* The app's own, on every page (config.headerBanner) */}
		{!!Banner && <Banner />}
		</>
	);
};

const styles = StyleSheet.create({
	item: {
		height: 40,
		width: 40,
		borderRadius: 20,
	},
	logoRight: {
		height: 32,
		width: 32,
	},
});